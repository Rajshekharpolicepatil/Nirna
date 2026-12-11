import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { theirRecordCollections } from '@/lib/accounts/accountRoles'
import type { User } from '@/payload-types'
import config from '@/payload.config'

/**
 * December 2026 (LOCAL database only): Roles and "Their records". The account form has a
 * "Super Admin (full access)" tick box and a list of Roles; the stored role is worked out from them.
 * "News Reporter" is a built-in Role used on its own. Rows set to "Their records" work on the
 * records picked once on the account.
 */
let payload: Payload
let admin: User
const run = `rol${Date.now().toString(36)}`
const ids = { users: [] as number[], places: [] as number[], presets: [] as number[] }
const pw = (k: number) => `Jackfruit-${k}-orchard-52!Qz`
const as = (user: unknown) => ({ overrideAccess: false as const, user: user as User })
const reload = async (id: number) => (await payload.findByID({ collection: 'users', id, depth: 0 })) as User
let n = 0
let reporterRole: number

const row = (module: string, switches: Record<string, boolean>, scope = 'all') => ({
  module,
  viewScope: scope,
  modifyScope: scope,
  view: false,
  create: false,
  edit: false,
  publish: false,
  delete: false,
  ...switches,
})

async function role(name: string, permissions: ReturnType<typeof row>[]) {
  const doc = await payload.create({ collection: 'permission-presets', data: { name: `${name} ${run}`, permissions } as never, ...as(admin) })
  ids.presets.push(doc.id)
  return doc
}

/** An account made the way the admin form makes it: as the Super Admin, with the tick box and Roles. */
async function account(data: Record<string, unknown>) {
  const k = ++n
  const u = await payload.create({
    collection: 'users',
    data: { email: `rol-${k}-${run}@test.local`, password: pw(k), name: `Person ${k}`, lastName: 'Test', fullAccess: false, permissionSets: [], ...data } as never,
    ...as(admin),
  })
  ids.users.push(u.id)
  return reload(u.id)
}

async function place(tag: string) {
  const doc = await payload.create({
    collection: 'places',
    data: { name: `Place ${tag} ${run}`, slug: `rol-${tag}-${run}-${++n}`, category: 'temple', _status: 'draft' } as never,
  })
  ids.places.push(doc.id)
  return doc
}

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  const a = await payload.create({
    collection: 'users',
    data: { email: `rol-admin-${run}@test.local`, password: pw(0), name: 'Roles', lastName: 'Admin', role: 'super-admin', accountStatus: 'active' } as never,
  })
  ids.users.push(a.id)
  admin = await reload(a.id)
  const builtIn = await payload.find({ collection: 'permission-presets', where: { role: { equals: 'reporter' } }, limit: 1, depth: 0 })
  reporterRole = builtIn.docs[0]!.id
})

afterAll(async () => {
  for (const id of ids.places) await payload.delete({ collection: 'places', id }).catch(() => undefined)
  for (const id of ids.users) {
    await payload.update({ collection: 'users', id, data: { accountStatus: 'deactivated' } as never }).catch(() => undefined)
    await payload.delete({ collection: 'users', id }).catch(() => undefined)
  }
  for (const id of ids.presets) await payload.delete({ collection: 'permission-presets', id }).catch(() => undefined)
})

describe('Account type from the form', () => {
  it('no tick, no Roles → Staff (can do nothing yet)', async () => {
    const u = await account({})
    expect(u.role).toBe('staff')
    expect(u.effectivePermissions).toEqual([])
  })

  it('Super Admin tick box → Super Admin; unticking (another account) → Staff', async () => {
    const u = await account({ fullAccess: true })
    expect(u.role).toBe('super-admin')
    // Saving something else keeps it a Super Admin.
    await payload.update({ collection: 'users', id: u.id, data: { lastName: 'Changed' } as never, ...as(admin) })
    expect((await reload(u.id)).role).toBe('super-admin')
    await payload.update({ collection: 'users', id: u.id, data: { fullAccess: false, permissionSets: [] } as never, ...as(admin) })
    expect((await reload(u.id)).role).toBe('staff')
  })

  it('built-in News Reporter Role → reporter; it cannot be combined with other Roles', async () => {
    const u = await account({ permissionSets: [reporterRole], coverageLocation: 'nirna' })
    expect(u.role).toBe('reporter')
    const other = await role('Events desk', [row('events', { view: true })])
    await expect(account({ permissionSets: [reporterRole, other.id], coverageLocation: 'nirna' })).rejects.toThrow(/built-in Role/)
    // A reporter still needs a coverage area.
    await expect(account({ permissionSets: [reporterRole] })).rejects.toThrow()
  })

  it('a reporter made by the server itself shows the News Reporter Role', async () => {
    const k = ++n
    const u = await payload.create({
      collection: 'users',
      data: { email: `rol-${k}-${run}@test.local`, password: pw(k), name: 'Server', lastName: 'Reporter', role: 'reporter', coverageLocation: 'bidar', accountStatus: 'active' } as never,
    })
    ids.users.push(u.id)
    const saved = await reload(u.id)
    expect(saved.role).toBe('reporter')
    expect((saved.permissionSets ?? []).map((s) => (typeof s === 'object' ? s.id : s))).toEqual([reporterRole])
    expect(saved.permissionSummary).toMatch(/News Reporter \(built in\)/)
  })
})

describe('Their records', () => {
  it('a Role set to "Their records" works only on the records picked on the account', async () => {
    const mine = await place('mine')
    const other = await place('other')
    const school = await role('Temple keeper', [row('places', { view: true, edit: true }, 'selected')])
    const u = await account({ permissionSets: [school.id], workRecords: [{ relationTo: 'places', value: mine.id }] })
    expect(u.role).toBe('staff')
    expect(u.permissionSummary).toMatch(/Their records \(1\)/)

    await payload.update({ collection: 'places', id: mine.id, data: { name: `Mine renamed ${run}` } as never, draft: true, ...as(u) })
    await expect(
      payload.update({ collection: 'places', id: other.id, data: { name: `Other renamed ${run}` } as never, draft: true, ...as(u) }),
    ).rejects.toThrow()

    // Picking another record later gives access to it too.
    await payload.update({
      collection: 'users',
      id: u.id,
      data: { workRecords: [{ relationTo: 'places', value: mine.id }, { relationTo: 'places', value: other.id }] } as never,
      ...as(admin),
    })
    await payload.update({ collection: 'places', id: other.id, data: { name: `Other renamed ${run}` } as never, draft: true, ...as(await reload(u.id)) })
  })
})

describe('Their records list', () => {
  it('offers only the kinds of records the chosen Roles and extra rows use with "Their records"', async () => {
    const temples = await role('Temple list', [row('places', { view: true, edit: true }, 'selected')])
    const office = await role('Office list', [row('events', { view: true, create: true })])
    const req = { payload } as never
    expect([...(await theirRecordCollections(req, { permissionSets: [] }))]).toEqual([])
    expect([...(await theirRecordCollections(req, { permissionSets: [office.id] }))]).toEqual([])
    expect([...(await theirRecordCollections(req, { permissionSets: [temples.id, office.id] }))]).toEqual(['places'])
    const both = await theirRecordCollections(req, {
      permissionSets: [{ id: temples.id }],
      permissions: [row('development-projects', { view: true }, 'selected')],
    })
    expect([...both].sort()).toEqual(['development-projects', 'places'])
  })
})

describe('Roles page', () => {
  it('lists the Roles without the old Super Admin preset; News Reporter cannot be deleted, own Roles can', async () => {
    const listed = await payload.find({ collection: 'permission-presets', limit: 100, depth: 0, ...as(admin) })
    expect(listed.docs.some((d) => d.role === 'super-admin')).toBe(false)
    expect(listed.docs.some((d) => d.id === reporterRole)).toBe(true)
    await expect(payload.delete({ collection: 'permission-presets', id: reporterRole, ...as(admin) })).rejects.toThrow()
    const mine = await role('Short-lived', [])
    await payload.delete({ collection: 'permission-presets', id: mine.id, ...as(admin) })
  })
})
