import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import {
  decideAccountDeletion,
  requestAccountDeletion,
  resendResidentVerification,
  revokeSessions,
} from '@/auth/accountAdmin'
import { EXPORT_COLUMNS, pickColumns } from '@/auth/accountExport'
import { verifyResidentEmail } from '@/auth/verifyResident'
import { runAccountMaintenance } from '@/lib/accounts/maintenance'
import type { Resident, User } from '@/payload-types'
import config from '@/payload.config'

/** Phase 3 — User Management (LOCAL database only). */
let payload: Payload
let admin: User
let admin2: User
const run = `m${Date.now().toString(36)}`
const ids = { users: [] as number[], residents: [] as number[], notifications: [] as number[] }
/** Test passwords that share nothing with the account's name or email (the password rule refuses those). */
const pw = (n: string | number) => `Mango-tree-${[...String(n)].reduce((sum, c) => sum * 31 + c.charCodeAt(0), 7) % 100000}-Aa!`
const as = (user: unknown) => ({ overrideAccess: false as const, user: user as User })
const idOf = (v: unknown) => (typeof v === 'object' && v ? (v as { id: number }).id : v)
const raw = (collection: 'users' | 'residents', id: number) =>
  payload.db.findOne<{ id: number } & Record<string, unknown>>({ collection, where: { id: { equals: id } } })

async function user(data: Partial<User>) {
  const n = ids.users.length
  const u = await payload.create({
    collection: 'users',
    data: { email: `um-${n}-${run}@test.local`, password: pw(`u${n}`), name: `User ${n}`, role: 'staff', accountStatus: 'active', ...data } as User,
  })
  ids.users.push(u.id)
  return u
}

async function resident(data: Partial<Resident> = {}) {
  const n = ids.residents.length
  const r = await payload.create({
    collection: 'residents',
    data: { email: `umr-${n}-${run}@test.local`, password: pw(`r${n}`), name: `Resident ${n}`, accountStatus: 'active', _verified: true, ...data } as never,
  })
  ids.residents.push(r.id)
  return r
}

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  admin = await user({ role: 'super-admin', name: 'Admin One' })
  admin2 = await user({ role: 'super-admin', name: 'Admin Two' })
})

afterAll(async () => {
  await payload.delete({ collection: 'notifications', where: { dedupeKey: { like: 'expiry:' } } }).catch(() => undefined)
  for (const id of ids.residents) await payload.delete({ collection: 'residents', id }).catch(() => undefined)
  for (const id of ids.users.reverse()) await payload.delete({ collection: 'users', id }).catch(() => undefined)
})

describe('Status changes, sign-ins and sessions', () => {
  it('records when and by whom the status changed, with the Super Admin’s reason; history is private', async () => {
    const s = await user({})
    await payload.update({ collection: 'users', id: s.id, data: { accountStatus: 'suspended', statusChange: { reason: 'On leave' } } as never, ...as(admin) })
    const after = await payload.findByID({ collection: 'users', id: s.id, ...as(admin) })
    expect(after.statusChange).toMatchObject({ reason: 'On leave', changedBy: expect.anything() })
    expect(after.statusChange?.changedAt).toBeTruthy()
    // Suspension keeps permissions and the account; reactivation restores access.
    await payload.update({ collection: 'users', id: s.id, data: { accountStatus: 'active' }, ...as(admin) })
    const back = await payload.findByID({ collection: 'users', id: s.id, ...as(admin) })
    expect(back.accountStatus).toBe('active')
    // The person cannot see or write the internal reason.
    const self = await payload.findByID({ collection: 'users', id: s.id, ...as(back) })
    expect(self.statusChange).toBeUndefined()
  })

  it('stores the last sign-in time', async () => {
    const s = await user({})
    await payload.login({ collection: 'users', data: { email: s.email, password: pw(`u${ids.users.length - 1}`) } })
    expect((await payload.findByID({ collection: 'users', id: s.id })).lastLoginAt).toBeTruthy()
    const r = await resident()
    await payload.login({ collection: 'residents', data: { email: r.email, password: pw(`r${ids.residents.length - 1}`) } })
    expect((await payload.findByID({ collection: 'residents', id: r.id })).lastLoginAt).toBeTruthy()
  })

  it('"Sign out everywhere" ends every session', async () => {
    const s = await user({})
    const n = ids.users.length - 1
    await payload.login({ collection: 'users', data: { email: s.email, password: pw(`u${n}`) } })
    await payload.login({ collection: 'users', data: { email: s.email, password: pw(`u${n}`) } })
    expect(((await raw('users', s.id))!.sessions as unknown[]).length).toBe(2)
    await revokeSessions(payload, 'users', s.id)
    expect(((await raw('users', s.id))!.sessions as unknown[]) ?? []).toHaveLength(0)
  })

  it('resending the verification email replaces the old link', async () => {
    const r = await resident({ accountStatus: 'pending-verification', _verified: false } as never)
    const first = (await raw('residents', r.id))!._verificationToken as string
    expect(await resendResidentVerification(payload, r.id)).toBe('sent')
    const second = (await raw('residents', r.id))!._verificationToken as string
    expect(second).not.toBe(first)
    expect(await verifyResidentEmail(first)).toBe(false)
    expect(await verifyResidentEmail(second)).toBe(true)
    expect(await resendResidentVerification(payload, r.id)).toBe('already-verified')
  })
})

describe('Resident deletion requests', () => {
  it('a reason is required, and rejecting makes the account active again', async () => {
    const r = await resident()
    await requestAccountDeletion(payload, r.id, 'Moving away')
    expect((await payload.findByID({ collection: 'residents', id: r.id })).accountStatus).toBe('deletion-requested')
    await expect(decideAccountDeletion(payload, { residentId: r.id, decision: 'rejected', reason: '  ', decidedBy: admin.id })).rejects.toThrow()
    await decideAccountDeletion(payload, { residentId: r.id, decision: 'rejected', reason: 'Open complaint still in progress', decidedBy: admin.id })
    const after = await payload.findByID({ collection: 'residents', id: r.id })
    expect(after.accountStatus).toBe('active')
    expect(after.deletionRequest).toMatchObject({ decision: 'rejected', decisionReason: 'Open complaint still in progress' })
  })

  it('approving erases personal details, ends sessions, keeps the anonymous record', async () => {
    const r = await resident({ lastName: 'Patil', mobile: '9845012345', ward: 'Ward 4' } as never)
    const n = ids.residents.length - 1
    await payload.login({ collection: 'residents', data: { email: r.email, password: pw(`r${n}`) } })
    await requestAccountDeletion(payload, r.id, 'Please delete my data, my phone is 98450')
    await decideAccountDeletion(payload, { residentId: r.id, decision: 'approved', reason: 'Requested by resident', decidedBy: admin.id })
    const after = await payload.findByID({ collection: 'residents', id: r.id })
    expect(after).toMatchObject({ name: 'Deleted resident', accountStatus: 'deleted' })
    expect(after.email).not.toBe(r.email)
    expect(after.lastName ?? null).toBeNull()
    expect(after.mobile ?? null).toBeNull()
    expect(after.ward ?? null).toBeNull()
    expect(after.deletionRequest?.reason ?? null).toBeNull()
    expect(after.deletionRequest?.decision).toBe('approved')
    expect(((await raw('residents', r.id))!.sessions as unknown[]) ?? []).toHaveLength(0)
    await expect(payload.login({ collection: 'residents', data: { email: r.email, password: pw(`r${n}`) } })).rejects.toThrow()
  })

  it('a resident cannot approve their own request or change the decision', async () => {
    const r = await resident()
    await requestAccountDeletion(payload, r.id, 'x')
    const self = { ...(await payload.findByID({ collection: 'residents', id: r.id })), collection: 'residents' }
    await payload.update({ collection: 'residents', id: r.id, data: { accountStatus: 'deleted', deletionRequest: { decision: 'approved' } } as never, ...as(self) })
    const after = await payload.findByID({ collection: 'residents', id: r.id })
    expect(after.accountStatus).toBe('deletion-requested')
    expect(after.deletionRequest?.decision).toBe('pending')
  })
})

describe('Resident deletion requests: the decision made in the admin (fields + save)', () => {
  const decide = (id: number, decision: string, decisionReason?: string) =>
    payload.update({ collection: 'residents', id, data: { deletionRequest: { decision, decisionReason } } as never, ...as(admin) })

  it('approving with a reason erases the personal details in the same save; no password is left', async () => {
    const r = await resident({ mobile: '9845012399', ward: 'Ward 7' } as never)
    const n = ids.residents.length - 1
    await requestAccountDeletion(payload, r.id, 'Please remove me')
    const saved = await decide(r.id, 'approved', 'Requested by the resident')
    expect(saved).toMatchObject({ name: 'Deleted resident', accountStatus: 'deleted' })
    expect(saved.email).toMatch(/@deleted\.invalid$/)
    expect(saved.mobile ?? null).toBeNull()
    expect(saved.deletionRequest).toMatchObject({ decision: 'approved', decisionReason: 'Requested by the resident', reason: null })
    expect(idOf(saved.deletionRequest?.decidedBy)).toBe(admin.id)
    expect(saved.deletionRequest?.decidedAt).toBeTruthy()
    const row = (await raw('residents', r.id))!
    expect(row.hash ?? null).toBeNull()
    expect(row.salt ?? null).toBeNull()
    await expect(payload.login({ collection: 'residents', data: { email: r.email, password: pw(`r${n}`) } })).rejects.toThrow()
  })

  it('a decision needs a reason (nothing changes without one)', async () => {
    const r = await resident()
    await requestAccountDeletion(payload, r.id, 'x')
    await expect(decide(r.id, 'rejected', '   ')).rejects.toThrow(/Reason for the decision/)
    await expect(decide(r.id, 'approved')).rejects.toThrow()
    const after = await payload.findByID({ collection: 'residents', id: r.id })
    expect(after.accountStatus).toBe('deletion-requested')
    expect(after.name).toBe(r.name)
  })

  it('rejecting makes the account active again; the request itself cannot be edited', async () => {
    const r = await resident()
    await requestAccountDeletion(payload, r.id, 'Original reason')
    const before = await payload.findByID({ collection: 'residents', id: r.id })
    const saved = await payload.update({
      collection: 'residents',
      id: r.id,
      data: { deletionRequest: { decision: 'rejected', decisionReason: 'Open complaint', reason: 'Changed', requestedAt: '2020-01-01T00:00:00.000Z', decidedBy: admin2.id } } as never,
      ...as(admin),
    })
    expect(saved.accountStatus).toBe('active')
    expect(saved.statusChange?.reason).toBe('Deletion request rejected: Open complaint')
    expect(saved.deletionRequest).toMatchObject({ decision: 'rejected', decisionReason: 'Open complaint', reason: 'Original reason' })
    expect(saved.deletionRequest?.requestedAt).toBe(before.deletionRequest?.requestedAt)
    expect(idOf(saved.deletionRequest?.decidedBy)).toBe(admin.id)
  })

  it('no open request: the decision fields are locked', async () => {
    const r = await resident()
    const saved = await decide(r.id, 'approved', 'Not requested')
    expect(saved.accountStatus).toBe('active')
    expect(saved.name).toBe(r.name)
    expect(saved.deletionRequest?.decision ?? null).toBeNull()
  })
})

describe('Daily account check (expiry)', () => {
  it('marks expired accounts and reminds every Super Admin once, 7 days ahead — never the staff member', async () => {
    const now = new Date()
    const past = await user({ name: 'Temp past', accessExpiresAt: new Date(now.getTime() - 3_600_000).toISOString() })
    const soon = await user({
      name: 'Temp soon',
      accessExpiresAt: new Date(now.getTime() + 3 * 86_400_000).toISOString(),
      permissions: [{ module: 'events', viewScope: 'all', modifyScope: 'all', view: true }],
    } as never)
    const later = await user({ name: 'Temp later', accessExpiresAt: new Date(now.getTime() + 30 * 86_400_000).toISOString() })

    const first = await runAccountMaintenance(payload, now)
    expect(first.expired).toBeGreaterThanOrEqual(1)
    expect((await payload.findByID({ collection: 'users', id: past.id })).accountStatus).toBe('expired')
    expect((await payload.findByID({ collection: 'users', id: later.id })).accountStatus).toBe('active')

    const forSoon = await payload.find({ collection: 'notifications', where: { dedupeKey: { like: `expiry:${soon.id}:` } }, limit: 50 })
    const recipients = forSoon.docs.map((d) => (typeof d.recipientUser === 'object' ? d.recipientUser?.id : d.recipientUser))
    expect(recipients).toEqual(expect.arrayContaining([admin.id, admin2.id]))
    expect(recipients).not.toContain(soon.id)
    expect(forSoon.docs[0]!.message).toContain('Events')
    expect(forSoon.docs[0]!.link).toBe(`/admin/collections/users/${soon.id}`)
    const forLater = await payload.count({ collection: 'notifications', where: { dedupeKey: { like: `expiry:${later.id}:` } } })
    expect(forLater.totalDocs).toBe(0)

    // Running again (e.g. a repeated delivery) sends nothing new.
    await runAccountMaintenance(payload, now)
    const again = await payload.count({ collection: 'notifications', where: { dedupeKey: { like: `expiry:${soon.id}:` } } })
    expect(again.totalDocs).toBe(forSoon.totalDocs)
  })

  it('notifications are private: only the recipient reads them, and may only mark them read', async () => {
    const owner = admin
    const other = admin2
    const n = await payload.create({
      collection: 'notifications',
      data: { title: `Private ${run}`, category: 'account', recipientUser: owner.id, dedupeKey: `expiry:test:${run}` },
    })
    await expect(payload.findByID({ collection: 'notifications', id: n.id, ...as(other) })).rejects.toThrow()
    const r = { ...(await resident()), collection: 'residents' }
    await expect(payload.findByID({ collection: 'notifications', id: n.id, ...as(r) })).rejects.toThrow()
    const read = await payload.update({ collection: 'notifications', id: n.id, data: { readAt: new Date().toISOString(), title: 'changed' }, ...as(owner) })
    expect(read.readAt).toBeTruthy()
    expect(read.title).not.toBe('changed')
    await expect(
      payload.create({ collection: 'notifications', data: { title: 'fake', category: 'account', recipientUser: other.id }, ...as(owner) }),
    ).rejects.toThrow()
  })
})

describe('Saved views and exports', () => {
  it('exports carry only listed columns — never passwords, hashes, tokens or sessions', () => {
    const row = { id: 1, name: 'A', email: 'a@x', hash: 'h', salt: 's', resetPasswordToken: 't', sessions: 'x', _verificationToken: 'v', registrationKey: 'k', mobile: '1' }
    for (const collection of ['users', 'residents'] as const) {
      const out = pickColumns(row, EXPORT_COLUMNS[collection])
      for (const secret of ['hash', 'salt', 'resetPasswordToken', 'sessions', '_verificationToken', 'registrationKey']) {
        expect(out).not.toHaveProperty(secret)
      }
      expect(out).toHaveProperty('email', 'a@x')
    }
  })

  it('only the Super Admin can use exports and every saved view; importing is closed to everyone', async () => {
    const s = await user({ permissions: [{ module: 'news', viewScope: 'all', modifyScope: 'all', view: true, create: true, edit: true, publish: true, delete: true }] } as never)
    await expect(payload.find({ collection: 'exports', ...as(s) })).rejects.toThrow()
    // Staff who work with News see the shared News views only (see saved-views.int.spec.ts).
    const staffViews = await payload.find({ collection: 'payload-query-presets', ...as(s), limit: 50 })
    expect(staffViews.docs.every((v) => v.relatedCollection === 'news')).toBe(true)
    await expect(payload.find({ collection: 'imports', ...as(admin) })).rejects.toThrow()
    await expect(payload.find({ collection: 'exports', ...as(admin) })).resolves.toBeTruthy()
    const views = await payload.find({ collection: 'payload-query-presets', ...as(admin), limit: 50 })
    expect(views.docs.map((v) => v.title)).toEqual(expect.arrayContaining(['Panchayat Staff', 'News Reporters']))
  })
})
