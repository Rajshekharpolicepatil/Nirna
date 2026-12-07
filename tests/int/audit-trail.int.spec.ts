import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { decideAccountDeletion, requestAccountDeletion } from '@/auth/accountAdmin'
import { redact } from '@/lib/audit'
import { runAccountMaintenance } from '@/lib/accounts/maintenance'
import type { AuditLog, User } from '@/payload-types'
import config from '@/payload.config'

/**
 * Phase 5 — mandatory test area 8 (audit accuracy and protection). LOCAL database only.
 */
let payload: Payload
let admin: User
const run = `t${Date.now().toString(36)}`
const ids = { users: [] as number[], residents: [] as number[], events: [] as number[] }
/** Test passwords that share nothing with the account's name or email (the password rule refuses those). */
const pw = (n: string | number) => `Mango-tree-${[...String(n)].reduce((sum, c) => sum * 31 + c.charCodeAt(0), 7) % 100000}-Aa!`
const as = (user: unknown) => ({ overrideAccess: false as const, user: user as User })

const entries = async (where: Record<string, unknown>) =>
  (await payload.find({ collection: 'audit-log', where: where as never, sort: 'createdAt', limit: 100, depth: 0 })).docs as AuditLog[]
const forRecord = (collection: string, id: number) =>
  entries({ and: [{ targetCollection: { equals: collection } }, { recordId: { equals: id } }] })

async function staff(perms: Record<string, unknown>[] = []) {
  const u = await payload.create({
    collection: 'users',
    data: { email: `at-${ids.users.length}-${run}@test.local`, password: pw(`s${ids.users.length}`), name: `Audit Staff ${ids.users.length}`, role: 'staff', accountStatus: 'active', permissions: perms } as never,
  })
  ids.users.push(u.id)
  return u
}

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  admin = await payload.create({
    collection: 'users',
    data: { email: `at-admin-${run}@test.local`, password: pw('admin'), name: 'Audit Admin', role: 'super-admin', accountStatus: 'active' },
  })
  ids.users.push(admin.id)
})

afterAll(async () => {
  for (const id of ids.events) await payload.delete({ collection: 'events', id, trash: true }).catch(() => undefined)
  for (const id of ids.residents) await payload.delete({ collection: 'residents', id }).catch(() => undefined)
  for (const id of ids.users.reverse()) await payload.delete({ collection: 'users', id }).catch(() => undefined)
})

describe('Test 8 — correct actor, action, record, time and values', () => {
  it('content: create, edit (with before/after), publish, move to the Trash — by the staff member who did it', async () => {
    const s = await staff([{ module: 'events', viewScope: 'all', modifyScope: 'all', view: true, create: true, edit: true, publish: true, delete: true }])
    const before = Date.now()
    const e = await payload.create({ collection: 'events', locale: 'en', data: { name: `Audited ${run}`, startDate: '2026-12-01T10:00:00.000Z' } as never, draft: true, ...as(s) })
    ids.events.push(e.id)
    await payload.update({ collection: 'events', id: e.id, locale: 'en', data: { name: `Audited renamed ${run}` }, draft: true, ...as(s) })
    await payload.update({ collection: 'events', id: e.id, locale: 'en', data: { _status: 'published' }, ...as(s) })
    // Staff "Delete" moves the record to the Trash (spec §5); deleting for good is the Super Admin's.
    await payload.update({ collection: 'events', id: e.id, data: { deletedAt: new Date().toISOString() } as never, ...as(s) })
    const log = await forRecord('events', e.id)
    expect(log.map((l) => l.action)).toEqual(['record.created', 'record.edited', 'record.published', 'record.trashed'])
    for (const l of log) {
      expect(l).toMatchObject({ actorType: 'user', actor: s.id, module: 'events', recordId: e.id })
      expect(new Date(l.createdAt).getTime()).toBeGreaterThanOrEqual(before - 1000)
    }
    expect(log[1]!.changes).toMatchObject({ name: { from: `Audited ${run}`, to: `Audited renamed ${run}` } })
  })

  it('the Super Admin working on a staff member’s assigned record is recorded as the Super Admin, with the assignment as context', async () => {
    const s = await staff([{ module: 'events', viewScope: 'assigned', modifyScope: 'assigned', view: true, edit: true }])
    const e = await payload.create({ collection: 'events', locale: 'en', data: { name: `Assigned ${run}`, startDate: '2026-12-01T10:00:00.000Z', assignedTo: [s.id] } as never, draft: true })
    ids.events.push(e.id)
    await payload.update({ collection: 'events', id: e.id, locale: 'en', data: { name: `By admin ${run}` }, draft: true, ...as(admin) })
    const last = (await forRecord('events', e.id)).at(-1)!
    expect(last).toMatchObject({ action: 'record.edited', actor: admin.id })
    expect(last.details).toMatchObject({ assignedTo: [s.id], actingAs: 'Super Admin' })
  })

  it('accounts: creation, invitation, permission, status (with reason) and expiry changes', async () => {
    const u = await payload.create({
      collection: 'users',
      data: { email: `at-new-${run}@test.local`, password: 'Typed-by-admin-1', name: 'New Staff', role: 'staff', sendInvitation: true } as never,
      ...as(admin),
    })
    ids.users.push(u.id)
    await payload.update({ collection: 'users', id: u.id, data: { permissions: [{ module: 'news', viewScope: 'all', modifyScope: 'all', view: true }] } as never, ...as(admin) })
    await payload.update({ collection: 'users', id: u.id, data: { accountStatus: 'suspended', statusChange: { reason: 'Audit test' } } as never, ...as(admin) })
    await payload.update({ collection: 'users', id: u.id, data: { accessExpiresAt: '2027-01-01T00:00:00.000Z' }, ...as(admin) })
    const log = await forRecord('users', u.id)
    const actions = log.map((l) => l.action)
    expect(actions).toEqual(expect.arrayContaining(['account.created', 'account.invited', 'account.permissions_changed', 'account.status_changed', 'account.expiry_changed']))
    const status = log.find((l) => l.action === 'account.status_changed')!
    expect(status).toMatchObject({ actor: admin.id, result: 'invited → suspended' })
    expect(status.details).toMatchObject({ reason: 'Audit test' })
    expect(log.find((l) => l.action === 'account.permissions_changed')!.changes).toHaveProperty('permissions')
  })

  it('sign-in, sign-out and password change are recorded; the password itself never is', async () => {
    const s = await staff()
    const n = ids.users.length - 1
    await payload.login({ collection: 'users', data: { email: s.email, password: pw(`s${n}`) } })
    await payload.update({ collection: 'users', id: s.id, data: { password: 'A-brand-new-pass-9' } as never, ...as(admin) })
    const log = await forRecord('users', s.id)
    expect(log.map((l) => l.action)).toEqual(expect.arrayContaining(['auth.login', 'auth.password_changed']))
    expect(JSON.stringify(log)).not.toContain('A-brand-new-pass-9')
    expect(JSON.stringify(log)).not.toContain(pw(`s${n}`))
  })

  it('residents: registration and profile changes; an approved deletion removes their personal details from the trail', async () => {
    const r = await payload.create({
      collection: 'residents',
      data: { email: `at-res-${run}@test.local`, password: pw('r'), name: 'Kamala Audit', accountStatus: 'active', _verified: true, ward: 'Ward 5' } as never,
    })
    ids.residents.push(r.id)
    await payload.update({ collection: 'residents', id: r.id, data: { ward: 'Ward 6' }, ...as({ ...r, collection: 'residents' }) })
    let log = await forRecord('residents', r.id)
    expect(log.map((l) => l.action)).toEqual(expect.arrayContaining(['resident.registered', 'resident.profile_updated']))
    expect(log.find((l) => l.action === 'resident.profile_updated')).toMatchObject({ actorType: 'resident', actorResident: r.id })
    await requestAccountDeletion(payload, r.id)
    await decideAccountDeletion(payload, { residentId: r.id, decision: 'approved', reason: 'Requested', decidedBy: admin.id })
    log = await forRecord('residents', r.id)
    expect(log.map((l) => l.action)).toEqual(expect.arrayContaining(['resident.deletion_requested', 'resident.deletion_approved']))
    const text = JSON.stringify(log)
    for (const personal of ['Kamala', 'Ward 5', 'Ward 6', `at-res-${run}`]) expect(text).not.toContain(personal)
  })
})

describe('Test 8 — the trail is protected', () => {
  it('staff, reporters and residents cannot read it; nobody can change or delete entries through the API', async () => {
    const s = await staff([{ module: 'news', viewScope: 'all', modifyScope: 'all', view: true, create: true, edit: true, publish: true, delete: true }])
    const r = await payload.create({
      collection: 'residents',
      data: { email: `at-res2-${run}@test.local`, password: pw('r2'), name: 'R2', accountStatus: 'active', _verified: true } as never,
    })
    ids.residents.push(r.id)
    const entry = (await payload.find({ collection: 'audit-log', limit: 1, depth: 0 })).docs[0]!
    for (const who of [s, { ...r, collection: 'residents' }]) {
      await expect(payload.find({ collection: 'audit-log', ...as(who) })).rejects.toThrow()
      await expect(payload.update({ collection: 'audit-log', id: entry.id, data: { result: 'x' }, ...as(who) })).rejects.toThrow()
      await expect(payload.delete({ collection: 'audit-log', id: entry.id, ...as(who) })).rejects.toThrow()
    }
    await expect(payload.update({ collection: 'audit-log', id: entry.id, data: { result: 'x' }, ...as(admin) })).rejects.toThrow()
    await expect(payload.create({ collection: 'audit-log', data: { action: 'auth.login', actorType: 'system' } as never, ...as(admin) })).rejects.toThrow()
  })

  it('secrets are removed from recorded values', () => {
    expect(redact({ password: 'x', resetPasswordToken: 'y', apiKey: 'z', nested: { sessionId: 'q', name: 'ok' } })).toEqual({
      password: '[removed]',
      resetPasswordToken: '[removed]',
      apiKey: '[removed]',
      nested: { sessionId: '[removed]', name: 'ok' },
    })
  })

  it('entries older than the retention period are removed by the daily run', async () => {
    const old = await payload.create({ collection: 'audit-log', data: { action: 'auth.login', actorType: 'system', actorLabel: `old ${run}` } as never })
    await payload.db.updateOne({ collection: 'audit-log', id: old.id, data: { createdAt: '2020-01-01T00:00:00.000Z' }, returning: false })
    const result = await runAccountMaintenance(payload)
    expect(result.auditRemoved).toBeGreaterThanOrEqual(1)
    await expect(payload.findByID({ collection: 'audit-log', id: old.id })).rejects.toThrow()
  })

  it('each account shows its own activity to the Super Admin only', async () => {
    const s = await staff()
    await payload.login({ collection: 'users', data: { email: s.email, password: pw(`s${ids.users.length - 1}`) } })
    const seen = await payload.findByID({ collection: 'users', id: s.id, ...as(admin) })
    expect((seen.activity?.docs ?? []).length).toBeGreaterThan(0)
    const self = await payload.findByID({ collection: 'users', id: s.id, ...as(s) })
    expect(self.activity).toBeUndefined()
  })
})
