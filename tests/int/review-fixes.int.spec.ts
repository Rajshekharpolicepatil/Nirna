import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { decideAccountDeletion, requestAccountDeletion } from '@/auth/accountAdmin'
import { FAILED_LOGINS_PER_ADDRESS, limitFailedLogins } from '@/auth/loginLimit'
import { ipHashOf } from '@/hooks/auditTrail'
import { writeAudit } from '@/lib/audit'
import type { User } from '@/payload-types'
import config from '@/payload.config'

/** Regression tests for the pre-release review of the roles & permissions work (LOCAL DB). */
let payload: Payload
let admin: User
const run = `v${Date.now().toString(36)}`
const ids = { users: [] as number[], news: [] as number[], events: [] as number[], residents: [] as number[] }
const as = (user: unknown) => ({ overrideAccess: false as const, user: user as User })

async function user(data: Record<string, unknown>) {
  const u = await payload.create({
    collection: 'users',
    data: { email: `rf-${ids.users.length}-${run}@test.local`, password: `pw-${run}-${ids.users.length}!Aa`, name: `RF ${ids.users.length}`, accountStatus: 'active', ...data } as never,
  })
  ids.users.push(u.id)
  return u
}

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  admin = await user({ role: 'super-admin' })
})

afterAll(async () => {
  await payload.delete({ collection: 'audit-log', where: { recordTitle: { like: run } } }).catch(() => undefined)
  for (const id of ids.news) await payload.delete({ collection: 'news', id, trash: true }).catch(() => undefined)
  for (const id of ids.events) await payload.delete({ collection: 'events', id }).catch(() => undefined)
  for (const id of ids.residents) await payload.delete({ collection: 'residents', id }).catch(() => undefined)
  for (const id of ids.users.reverse()) await payload.delete({ collection: 'users', id }).catch(() => undefined)
})

describe('Version history follows the record scope', () => {
  it('assigned-only staff see the history of assigned records only (News and Events), without errors', async () => {
    const s = await user({ role: 'staff', permissions: [{ module: 'news', viewScope: 'assigned', modifyScope: 'assigned', view: true }, { module: 'events', viewScope: 'assigned', modifyScope: 'assigned', view: true }] })
    const mk = async (assignedTo: number[]) => {
      const n = await payload.create({ collection: 'news', locale: 'en', data: { title: `RF news ${run} ${assignedTo.length}`, category: 'village', coverageLocation: 'nirna', newsOrigin: 'admin', assignedTo } as never })
      ids.news.push(n.id)
      const e = await payload.create({ collection: 'events', locale: 'en', data: { name: `RF event ${run} ${assignedTo.length}`, startDate: '2026-12-01T10:00:00.000Z', _status: 'draft', assignedTo } as never })
      ids.events.push(e.id)
      return { n: n.id, e: e.id }
    }
    const mine = await mk([s.id])
    const other = await mk([])
    for (const [collection, key] of [['news', 'n'], ['events', 'e']] as const) {
      const visible = await payload.findVersions({ collection, where: { parent: { in: [mine[key], other[key]] } }, limit: 50, ...as(s) })
      const parents = visible.docs.map((v) => (typeof v.parent === 'object' ? (v.parent as { id: number }).id : v.parent))
      expect(parents, collection).toContain(mine[key])
      expect(parents, collection).not.toContain(other[key])
    }
  })

  it('reporters can see the history of articles they can read', async () => {
    const r = await user({ role: 'reporter', coverageLocation: 'nirna' })
    const n = await payload.create({ collection: 'news', locale: 'en', data: { title: `RF other ${run}`, category: 'village', coverageLocation: 'nirna', newsOrigin: 'admin' } as never })
    ids.news.push(n.id)
    const v = await payload.findVersions({ collection: 'news', where: { parent: { equals: n.id } }, ...as(r) })
    expect(v.docs.length).toBeGreaterThan(0)
  })
})

describe('Delete without Edit', () => {
  it('moves News to the Trash but cannot change it on the way', async () => {
    const s = await user({ role: 'staff', permissions: [{ module: 'news', viewScope: 'all', modifyScope: 'all', view: true, delete: true }] })
    const n = await payload.create({ collection: 'news', locale: 'en', data: { title: `RF keep ${run}`, category: 'village', coverageLocation: 'nirna', newsOrigin: 'admin' } as never })
    ids.news.push(n.id)
    await expect(
      payload.update({ collection: 'news', id: n.id, locale: 'en', data: { deletedAt: new Date().toISOString(), title: 'Changed while deleting' }, ...as(s) }),
    ).rejects.toThrow(/not change/)
    await payload.update({ collection: 'news', id: n.id, data: { deletedAt: new Date().toISOString() }, ...as(s) })
    const after = await payload.findByID({ collection: 'news', id: n.id, locale: 'en', trash: true })
    expect(after).toMatchObject({ title: `RF keep ${run}`, status: 'deleted' })
  })
})

describe('Per-address sign-in limit on Payload’s own login endpoints', () => {
  it('refuses a sign-in after too many failures from the same address', async () => {
    const headers = new Headers({ 'x-real-ip': `203.0.113.${Math.floor(Math.random() * 200)}` })
    const ipHash = ipHashOf(headers)!
    const req = { payload, headers } as never
    await expect(limitFailedLogins({ args: {}, operation: 'login', req } as never)).resolves.toBeTruthy()
    for (let i = 0; i < FAILED_LOGINS_PER_ADDRESS; i++) {
      await writeAudit(payload, undefined, { action: 'auth.login_failed', module: 'auth', recordTitle: `rf ${run}`, ipHash })
    }
    await expect(limitFailedLogins({ args: {}, operation: 'login', req } as never)).rejects.toThrow(/Too many failed sign-ins/)
    // Other addresses and other operations are unaffected.
    const elsewhere = { payload, headers: new Headers({ 'x-real-ip': '198.51.100.7' }) } as never
    await expect(limitFailedLogins({ args: {}, operation: 'login', req: elsewhere } as never)).resolves.toBeTruthy()
    await expect(limitFailedLogins({ args: {}, operation: 'update', req } as never)).resolves.toBeTruthy()
  })
})

describe('Privacy and notifications', () => {
  it('an approved deletion also removes the email from failed sign-in and reset entries', async () => {
    const email = `rf-res-${run}@test.local`
    const r = await payload.create({ collection: 'residents', data: { email, password: `pw-${run}-r!Aa`, name: 'RF Resident', accountStatus: 'active', _verified: true } as never })
    ids.residents.push(r.id)
    await writeAudit(payload, undefined, { action: 'auth.login_failed', module: 'auth', targetCollection: 'residents', recordTitle: email })
    await writeAudit(payload, undefined, { action: 'auth.password_reset_requested', module: 'auth', targetCollection: 'residents', recordTitle: email })
    await requestAccountDeletion(payload, r.id)
    await decideAccountDeletion(payload, { residentId: r.id, decision: 'approved', reason: 'Requested', decidedBy: admin.id })
    const left = await payload.count({ collection: 'audit-log', where: { recordTitle: { equals: email } } })
    expect(left.totalDocs).toBe(0)
  })

  it('notification links must stay on this site', async () => {
    for (const link of ['//phish.example/x', 'https://phish.example', '/\\phish.example']) {
      await expect(payload.create({ collection: 'notifications', data: { title: 'x', category: 'account', link, recipientUser: admin.id } })).rejects.toThrow()
    }
    const ok = await payload.create({ collection: 'notifications', data: { title: `RF ok ${run}`, category: 'account', link: '/kn/news', recipientUser: admin.id } })
    await payload.delete({ collection: 'notifications', id: ok.id })
  })

  it('the Super Admin cannot delete notifications meant for someone else', async () => {
    const r = await payload.create({ collection: 'residents', data: { email: `rf-res2-${run}@test.local`, password: `pw-${run}-r2!Aa`, name: 'RF R2', accountStatus: 'active', _verified: true } as never })
    ids.residents.push(r.id)
    const n = await payload.create({ collection: 'notifications', data: { title: `RF for resident ${run}`, category: 'announcement', recipientResident: r.id } })
    await expect(payload.delete({ collection: 'notifications', id: n.id, ...as(admin) })).rejects.toThrow()
    await payload.delete({ collection: 'notifications', id: n.id })
  })

  it('a sign-in still records the time (direct write, no extra account hooks)', async () => {
    const s = await user({ role: 'staff' })
    await payload.login({ collection: 'users', data: { email: s.email, password: `pw-${run}-${ids.users.length - 1}!Aa` } })
    const after = await payload.findByID({ collection: 'users', id: s.id })
    expect(after.lastLoginAt).toBeTruthy()
    const edits = await payload.count({ collection: 'audit-log', where: { and: [{ recordId: { equals: s.id } }, { action: { equals: 'account.updated' } }] } })
    expect(edits.totalDocs).toBe(0)
  })
})
