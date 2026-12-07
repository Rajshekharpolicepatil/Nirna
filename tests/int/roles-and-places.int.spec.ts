import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import type { Resident, User } from '@/payload-types'
import config from '@/payload.config'

/**
 * Map improvements and account management (November 2026 request): the Super Admin's whole
 * "add a person" flow, and who may create Temple / Church / Masjid places — through the real
 * server rules (Local API with each person's access, as REST applies). LOCAL test database;
 * emails are captured, never sent; everything created here is removed afterwards.
 */
let payload: Payload
const run = `rp${Date.now().toString(36)}`
const STRONG = 'Mango-orchard-4471-Qz'
const made = { users: [] as number[], residents: [] as number[], places: [] as number[] }
let superAdmin: User
const sent: { to: string; subject: string; html: string }[] = []

const asUser = (u: User) => ({ overrideAccess: false as const, user: { ...u, collection: 'users' } as never })
const asResident = (r: Resident) => ({ overrideAccess: false as const, user: { ...r, collection: 'residents' } as never })
const grant = (module: string, scope: string, ...actions: string[]) => ({
  module,
  viewScope: scope,
  modifyScope: scope,
  ...Object.fromEntries(['view', 'create', 'edit', 'publish', 'delete'].map((a) => [a, actions.includes(a)])),
})
async function activeUser(tag: string, role: User['role'], extra: Record<string, unknown> = {}) {
  const u = await payload.create({
    collection: 'users',
    data: { email: `rp-${tag}-${run}@test.local`, password: STRONG, name: `Roles ${tag}`, role, accountStatus: 'active', ...extra } as never,
  })
  made.users.push(u.id)
  return (await payload.update({ collection: 'users', id: u.id, data: { accountStatus: 'active' } as never })) as User
}
const login = (email: string, password: string) => payload.login({ collection: 'users', data: { email, password } })
let n = 0
const newPlace = (category: string, extra: Record<string, unknown> = {}) => ({
  name: `${category} ${run}`,
  slug: `${category}-${run}-${++n}`,
  category,
  ...extra,
})

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  vi.spyOn(payload, 'sendEmail').mockImplementation(async (m) => {
    sent.push(m as never)
    return undefined as never
  })
  superAdmin = await activeUser('sa', 'super-admin')
})

afterAll(async () => {
  vi.restoreAllMocks()
  for (const id of made.places) await payload.delete({ collection: 'places', id }).catch(() => undefined)
  for (const id of made.users) await payload.delete({ collection: 'users', id }).catch(() => undefined)
  for (const id of made.residents) await payload.delete({ collection: 'residents', id }).catch(() => undefined)
})

describe('Super Admin adds a person (native admin flow, enforced on the server)', () => {
  it('create with role, module switches and scope → invited → sets a password from the link → active', async () => {
    const email = `rp-new-staff-${run}@test.local`
    const created = (await payload.create({
      collection: 'users',
      data: {
        email,
        name: 'New Places Editor',
        // "Email an invitation instead": whatever is typed is thrown away and the person chooses
        // their own password from the link.
        password: 'temp',
        sendInvitation: true,
        role: 'staff',
        permissions: [grant('places', 'all', 'view', 'create', 'edit')],
      } as never,
      ...asUser(superAdmin),
    })) as User
    made.users.push(created.id)
    expect(created).toMatchObject({ role: 'staff', accountStatus: 'invited' })
    expect(created.permissions?.[0]).toMatchObject({ module: 'places', viewScope: 'all', modifyScope: 'all', view: true, create: true, edit: true, publish: false, delete: false })
    // The invitation went to that person (and nobody else).
    await vi.waitFor(() => expect(sent.some((m) => m.to === email)).toBe(true), { timeout: 10_000 })
    // The typed temporary password does not work.
    await expect(login(email, 'temp')).rejects.toThrow()

    // From the invitation link: they set their own password, sign in, and the account is active.
    const token = await payload.forgotPassword({ collection: 'users', data: { email }, disableEmail: true })
    await payload.resetPassword({ collection: 'users', data: { token: token!, password: STRONG }, overrideAccess: true })
    await login(email, STRONG)
    const after = (await payload.findByID({ collection: 'users', id: created.id, depth: 0 })) as User
    expect(after.accountStatus).toBe('active')

    // Suspended by the Super Admin (with a reason): refused at once.
    await payload.update({ collection: 'users', id: created.id, data: { accountStatus: 'suspended', statusChange: { reason: 'Left the office' } } as never, ...asUser(superAdmin) })
    await expect(login(email, STRONG)).rejects.toThrow()
  })

  it('nobody but the Super Admin can add people or hand out roles and permissions', async () => {
    const staff = await activeUser('editor', 'staff', { permissions: [grant('places', 'all', 'view', 'create', 'edit', 'publish')] })
    const reporter = await activeUser('reporter', 'reporter', { coverageLocation: 'nirna' })
    for (const [who, u] of [['staff', staff], ['reporter', reporter]] as const) {
      await expect(
        payload.create({ collection: 'users', data: { email: `rp-by-${who}-${run}@test.local`, password: STRONG, name: 'Sneaky', role: 'super-admin' } as never, ...asUser(u) }),
        who,
      ).rejects.toThrow()
      // Nor give themselves more.
      await payload.update({ collection: 'users', id: u.id, data: { role: 'super-admin', permissions: [grant('news', 'all', 'view', 'create', 'edit', 'publish', 'delete')] } as never, ...asUser(u) }).catch(() => undefined)
      const now = (await payload.findByID({ collection: 'users', id: u.id, depth: 0 })) as User
      expect(now.role, who).toBe(u.role)
      expect(JSON.stringify(now.permissions ?? []), who).toBe(JSON.stringify(u.permissions ?? []))
    }
  })
})

describe('Temple, Church and Masjid places', () => {
  it('the Super Admin creates each category; an existing temple stays as it is', async () => {
    const temple = await payload.create({ collection: 'places', data: newPlace('temple') as never, ...asUser(superAdmin) })
    made.places.push(temple.id)
    for (const category of ['church', 'masjid']) {
      const doc = await payload.create({ collection: 'places', data: newPlace(category) as never, ...asUser(superAdmin) })
      made.places.push(doc.id)
      expect(doc.category).toBe(category)
    }
    expect((await payload.findByID({ collection: 'places', id: temple.id, draft: true })).category).toBe('temple')
    // Not a category: refused.
    await expect(payload.create({ collection: 'places', data: newPlace('mosque') as never, ...asUser(superAdmin) })).rejects.toThrow()
  })

  it('staff with Places → Create may add one; staff without Places rights, reporters and residents may not', async () => {
    const editor = await activeUser('places-editor', 'staff', { permissions: [grant('places', 'all', 'view', 'create')] })
    const doc = await payload.create({ collection: 'places', data: newPlace('masjid') as never, ...asUser(editor) })
    made.places.push(doc.id)
    expect(doc._status).toBe('draft') // no Publish switch → stays a draft

    const newsOnly = await activeUser('news-only', 'staff', { permissions: [grant('news', 'all', 'view', 'create', 'edit', 'publish')] })
    const reporter = await activeUser('reporter2', 'reporter', { coverageLocation: 'nirna' })
    const resident = (await payload.create({
      collection: 'residents',
      data: { email: `rp-res-${run}@test.local`, password: STRONG, name: 'Resident Author', accountStatus: 'active', _verified: true } as never,
      disableVerificationEmail: true,
    })) as Resident
    made.residents.push(resident.id)
    for (const [who, opts] of [
      ['staff without Places', asUser(newsOnly)],
      ['reporter', asUser(reporter)],
      ['resident', asResident(resident)],
    ] as const) {
      await expect(payload.create({ collection: 'places', data: newPlace('church') as never, ...opts }), who).rejects.toThrow()
      await expect(payload.update({ collection: 'places', id: doc.id, data: { category: 'temple' } as never, ...opts }), who).rejects.toThrow()
    }
    // Residents cannot author news either (they would need a separate News Reporter account).
    await expect(
      payload.create({ collection: 'news', data: { title: `Resident news ${run}` } as never, ...asResident(resident) }),
    ).rejects.toThrow()
  })
})
