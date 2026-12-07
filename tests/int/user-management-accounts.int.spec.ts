import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { matchesStoredPassword } from '@/auth/passwordPolicy'
import { applyPresetRows, DEFAULT_PRESETS, describeRows } from '@/lib/accounts/presets'
import type { User } from '@/payload-types'
import config from '@/payload.config'

/**
 * User Management milestone, Stage U1 (owner's spec 2026-12-05; LOCAL database only):
 * typed initial passwords, presets, separate "see" and "change" record scopes with Selected records,
 * delegated password resets (which end the person's sessions), and the audit trail for all of it.
 */
let payload: Payload
let admin: User
const run = `uma${Date.now().toString(36)}`
const ids = { users: [] as number[], places: [] as number[], presets: [] as number[] }
const pw = (n: string | number) => `Kiwi-river-${[...String(n)].reduce((sum, c) => sum * 31 + c.charCodeAt(0), 11) % 100000}-Zz!`
const as = (user: unknown) => ({ overrideAccess: false as const, user: user as User })
const raw = (id: number) => payload.db.findOne<{ id: number } & Record<string, unknown>>({ collection: 'users', where: { id: { equals: id } } })
const reload = async (u: User) => (await payload.findByID({ collection: 'users', id: u.id, depth: 0 })) as User
let n = 0

async function user(data: Partial<User> & Record<string, unknown> = {}) {
  const k = ++n
  const u = await payload.create({
    collection: 'users',
    data: { email: `uma-${k}-${run}@test.local`, password: pw(`u${k}`), name: `Account ${k}`, role: 'staff', accountStatus: 'active', ...data } as User,
  })
  ids.users.push(u.id)
  return u
}

async function place(tag: string, extra: Record<string, unknown> = {}) {
  const doc = await payload.create({
    collection: 'places',
    data: { name: `Place ${tag} ${run}`, slug: `uma-${tag}-${run}-${++n}`, category: 'temple', _status: 'draft', ...extra } as never,
  })
  ids.places.push(doc.id)
  return doc
}

const auditFor = async (id: number, action: string) =>
  (
    await payload.find({
      collection: 'audit-log',
      where: { and: [{ targetCollection: { equals: 'users' } }, { recordId: { equals: id } }, { action: { equals: action } }] },
      sort: '-createdAt',
      depth: 0,
    })
  ).docs

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  admin = await user({ role: 'super-admin', name: 'UM Admin' })
  // The milestone migration creates the presets; a pushed test database may not have them yet.
  for (const preset of DEFAULT_PRESETS) {
    const found = await payload.count({ collection: 'permission-presets', where: { name: { equals: preset.name } } })
    if (!found.totalDocs) ids.presets.push((await payload.create({ collection: 'permission-presets', data: preset as never })).id)
  }
})

afterAll(async () => {
  for (const id of ids.places) await payload.delete({ collection: 'places', id }).catch(() => undefined)
  for (const id of ids.users.reverse()) await payload.delete({ collection: 'users', id }).catch(() => undefined)
  for (const id of ids.presets) await payload.delete({ collection: 'permission-presets', id }).catch(() => undefined)
})

describe('Creating an account: the typed password is the password (spec §7)', () => {
  it('a Super Admin sets the initial password: the account is Active and that password signs in', async () => {
    const email = `uma-direct-${run}@test.local`
    const password = pw('direct')
    const u = await payload.create({
      collection: 'users',
      data: { email, password, name: 'Direct Password', role: 'staff' } as never,
      ...as(admin),
    })
    ids.users.push(u.id)
    expect(u.accountStatus).toBe('active')
    expect(u.invitationSentAt ?? null).toBeNull()
    expect(await matchesStoredPassword((await raw(u.id)) as { hash?: string; salt?: string }, password)).toBe(true)
    const login = await payload.login({ collection: 'users', data: { email, password } })
    expect(login.user?.id).toBe(u.id)
    expect(await auditFor(u.id, 'account.invited')).toHaveLength(0)
  })

  it('the full password rule applies to a typed initial password', async () => {
    await expect(
      payload.create({
        collection: 'users',
        data: { email: `uma-weak-${run}@test.local`, password: 'abc', name: 'Weak Password', role: 'staff' } as never,
        ...as(admin),
      }),
    ).rejects.toThrow()
  })

  it('a saved password is never returned', async () => {
    const u = await payload.findByID({ collection: 'users', id: admin.id, ...as(admin) })
    expect(u).not.toHaveProperty('password')
    expect(u).not.toHaveProperty('hash')
    expect(u).not.toHaveProperty('salt')
  })
})

describe('Permission presets (spec §2B)', () => {
  it('choosing a preset on a new account copies its role and rows', async () => {
    const school = (await payload.find({ collection: 'permission-presets', where: { name: { equals: 'School Staff' } } })).docs[0]!
    const u = await payload.create({
      collection: 'users',
      data: { email: `uma-preset-${run}@test.local`, password: pw('preset'), name: 'Preset Person', role: 'reporter', permissionPreset: school.id } as never,
      ...as(admin),
    })
    ids.users.push(u.id)
    expect(u.role).toBe('staff')
    expect(u.permissions).toHaveLength(1)
    expect(u.permissions?.[0]).toMatchObject({ module: 'facilities', viewScope: 'selected', modifyScope: 'selected', view: true, create: true, edit: true, publish: false, delete: false })
  })

  it('applying a preset replaces the rows but keeps records already selected for the same module', () => {
    const previous = [
      { module: 'facilities', viewScope: 'selected', modifyScope: 'selected', view: true, selectedRecords: [{ relationTo: 'facilities', value: 7 }] },
      { module: 'news', viewScope: 'all', modifyScope: 'all', view: true, publish: true },
    ]
    const school = DEFAULT_PRESETS.find((p) => p.name === 'School Staff')!
    const final = applyPresetRows(previous, school.permissions)
    expect(final).toHaveLength(1)
    expect(final[0]).toMatchObject({ module: 'facilities', edit: true, selectedRecords: [{ relationTo: 'facilities', value: 7 }] })
    expect(describeRows(final)[0]).toContain('1 selected')
  })

  it('changing one account never changes the preset (and only the Super Admin sees presets)', async () => {
    const u = await user()
    await expect(payload.find({ collection: 'permission-presets', ...as(u) })).rejects.toThrow()
    const before = (await payload.find({ collection: 'permission-presets', where: { name: { equals: 'Hospital Staff' } } })).docs[0]!
    const h = await payload.create({
      collection: 'users',
      data: { email: `uma-hosp-${run}@test.local`, password: pw('hosp'), name: 'Hospital Person', role: 'staff', permissionPreset: before.id } as never,
      ...as(admin),
    })
    ids.users.push(h.id)
    await payload.update({ collection: 'users', id: h.id, data: { permissions: [{ module: 'facilities', viewScope: 'all', modifyScope: 'all', view: true, publish: true }] } as never, ...as(admin) })
    const after = await payload.findByID({ collection: 'permission-presets', id: before.id, depth: 0 })
    expect(after.permissions).toEqual(before.permissions)
  })
})

describe('Record access: what you can see and what you can change (spec §2C)', () => {
  it('"see all, change selected": every record is visible, only the selected one can be changed', async () => {
    const mine = await place('mine')
    const other = await place('other')
    const u = await user({
      permissions: [
        { module: 'places', viewScope: 'all', modifyScope: 'selected', view: true, edit: true, selectedRecords: [{ relationTo: 'places', value: mine.id }] },
      ],
    } as never)
    const seen = await payload.find({ collection: 'places', where: { id: { in: [mine.id, other.id] } }, draft: true, ...as(u) })
    expect(seen.docs.map((d) => d.id).sort()).toEqual([mine.id, other.id].sort())
    await payload.update({ collection: 'places', id: mine.id, data: { name: `Edited ${run}` } as never, draft: true, ...as(u) })
    await expect(payload.update({ collection: 'places', id: other.id, data: { name: `Nope ${run}` } as never, draft: true, ...as(u) })).rejects.toThrow()
  })

  it('"selected" for viewing too: other records are not visible at all (published ones excepted)', async () => {
    const mine = await place('mine2')
    const other = await place('other2')
    const u = await user({
      permissions: [{ module: 'places', viewScope: 'selected', modifyScope: 'selected', view: true, edit: true, selectedRecords: [{ relationTo: 'places', value: mine.id }] }],
    } as never)
    const seen = await payload.find({ collection: 'places', where: { id: { in: [mine.id, other.id] } }, draft: true, ...as(u) })
    expect(seen.docs.map((d) => d.id)).toEqual([mine.id])
  })

  it('records a person creates under a limited scope are assigned to them, so they keep working on them', async () => {
    const u = await user({ permissions: [{ module: 'places', viewScope: 'selected', modifyScope: 'selected', view: true, create: true, edit: true }] } as never)
    const doc = await payload.create({
      collection: 'places',
      data: { name: `Created ${run}`, slug: `uma-created-${run}`, category: 'temple' } as never,
      draft: true,
      ...as(u),
    })
    ids.places.push(doc.id)
    await payload.update({ collection: 'places', id: doc.id, data: { name: `Created and edited ${run}` } as never, draft: true, ...as(u) })
  })

  it('the rules are checked on the server', async () => {
    const p = await place('rule')
    const bad = async (permissions: unknown) => {
      const u = await user()
      return payload.update({ collection: 'users', id: u.id, data: { permissions } as never, ...as(admin) })
    }
    // Changing can never be wider than seeing.
    await expect(bad([{ module: 'places', viewScope: 'assigned', modifyScope: 'all', view: true, edit: true }])).rejects.toThrow()
    // Selected records must belong to the row's module.
    await expect(bad([{ module: 'events', viewScope: 'selected', modifyScope: 'selected', view: true, selectedRecords: [{ relationTo: 'places', value: p.id }] }])).rejects.toThrow()
    // Finance: all records only; department only where records have departments.
    await expect(bad([{ module: 'finance', viewScope: 'selected', modifyScope: 'selected', view: true }])).rejects.toThrow()
    await expect(bad([{ module: 'places', viewScope: 'department', modifyScope: 'department', view: true }])).rejects.toThrow()
  })

  it('a person cannot change their own permissions', async () => {
    const u = await user({ permissions: [{ module: 'places', viewScope: 'all', modifyScope: 'all', view: true }] } as never)
    await payload.update({ collection: 'users', id: u.id, data: { permissions: [{ module: 'places', viewScope: 'all', modifyScope: 'all', view: true, publish: true, delete: true }] } as never, ...as(u) })
    expect((await reload(u)).permissions?.[0]).toMatchObject({ publish: false, delete: false })
  })
})

describe('Audit trail for permission changes', () => {
  it('a switch changed inside an existing row is recorded (not only added or removed rows)', async () => {
    const u = await user({ permissions: [{ module: 'places', viewScope: 'all', modifyScope: 'all', view: true }] } as never)
    const row = (await reload(u)).permissions![0]!
    await payload.update({ collection: 'users', id: u.id, data: { permissions: [{ ...row, publish: true }] } as never, ...as(admin) })
    const entry = (await auditFor(u.id, 'account.permissions_changed'))[0]
    expect(entry).toBeTruthy()
    expect(JSON.stringify(entry?.changes)).toContain('"publish":true')
  })
})

describe("Delegated password resets (spec §2B, §7)", () => {
  it('a delegate sets a new password for an assigned account: it works at once and every session of that person ends', async () => {
    const target = await user({ name: 'Reset Target' })
    const targetPassword = pw('u' + n)
    await payload.login({ collection: 'users', data: { email: target.email, password: targetPassword } })
    expect(((await raw(target.id))!.sessions as unknown[]).length).toBeGreaterThan(0)
    const delegate = await user({ name: 'Password Manager', canResetPasswords: true, passwordResetTargets: [target.id] } as never)
    const fresh = pw('fresh-for-target')
    await payload.update({ collection: 'users', id: target.id, data: { password: fresh } as never, ...as(await reload(delegate)) })
    expect(((await raw(target.id))!.sessions as unknown[]) ?? []).toHaveLength(0)
    const login = await payload.login({ collection: 'users', data: { email: target.email, password: fresh } })
    expect(login.user?.id).toBe(target.id)
    const entry = (await auditFor(target.id, 'auth.password_changed'))[0]
    expect(entry).toMatchObject({ actor: delegate.id })
    expect(entry?.details).toMatchObject({ setBy: 'delegate' })
    expect(JSON.stringify(entry)).not.toContain(fresh)
  })

  it('a delegate can change nothing else on that account, and cannot reach other accounts', async () => {
    const target = await user({ name: 'Untouchable Name' })
    const stranger = await user({ name: 'Not Assigned' })
    const delegate = await reload(await user({ canResetPasswords: true, passwordResetTargets: [target.id] } as never))
    // Name, role, status and permissions are ignored or refused.
    await payload
      .update({ collection: 'users', id: target.id, data: { name: 'Renamed', role: 'super-admin', accountStatus: 'suspended', password: pw('again') } as never, ...as(delegate) })
      .catch(() => undefined)
    const after = await reload(target)
    expect(after).toMatchObject({ name: 'Untouchable Name', role: 'staff', accountStatus: 'active' })
    // Without a new password the save is refused.
    await expect(payload.update({ collection: 'users', id: target.id, data: { name: 'Renamed' } as never, ...as(delegate) })).rejects.toThrow()
    // Accounts not assigned: invisible and untouchable.
    await expect(payload.findByID({ collection: 'users', id: stranger.id, ...as(delegate) })).rejects.toThrow()
    await expect(payload.update({ collection: 'users', id: stranger.id, data: { password: pw('x') } as never, ...as(delegate) })).rejects.toThrow()
    // The assigned account's permissions stay hidden from the delegate.
    await payload.update({ collection: 'users', id: target.id, data: { permissions: [{ module: 'events', viewScope: 'all', modifyScope: 'all', view: true }] } as never })
    const seen = await payload.findByID({ collection: 'users', id: target.id, ...as(delegate) })
    expect(seen.permissions ?? []).toHaveLength(0)
    expect(seen).not.toHaveProperty('canResetPasswords')
  })

  it('Super Admin accounts can never be assigned, and the permission does nothing once switched off', async () => {
    const target = await user()
    await expect(user({ canResetPasswords: true, passwordResetTargets: [admin.id] } as never)).rejects.toThrow()
    const delegate = await user({ canResetPasswords: true, passwordResetTargets: [target.id] } as never)
    await payload.update({ collection: 'users', id: delegate.id, data: { canResetPasswords: false } as never, ...as(admin) })
    await expect(
      payload.update({ collection: 'users', id: target.id, data: { password: pw('off') } as never, ...as(await reload(delegate)) }),
    ).rejects.toThrow()
  })

  it('a Super Admin resetting a password also ends every session of that person', async () => {
    const target = await user()
    await payload.login({ collection: 'users', data: { email: target.email, password: pw('u' + n) } })
    await payload.update({ collection: 'users', id: target.id, data: { password: pw('admin-set') } as never, ...as(admin) })
    expect(((await raw(target.id))!.sessions as unknown[]) ?? []).toHaveLength(0)
    expect((await auditFor(target.id, 'auth.password_changed'))[0]?.details).toMatchObject({ setBy: 'super-admin' })
  })
})

describe('Deleting accounts (spec §6)', () => {
  it('a Super Admin deletes an account directly (no deactivation first); themselves and the last Super Admin are protected', async () => {
    const u = await user()
    await payload.delete({ collection: 'users', id: u.id, ...as(admin) })
    await expect(payload.findByID({ collection: 'users', id: u.id })).rejects.toThrow()
    await expect(payload.delete({ collection: 'users', id: admin.id, ...as(admin) })).rejects.toThrow()
  })
})
