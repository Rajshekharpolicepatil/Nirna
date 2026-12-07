import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { isActive } from '@/access/roles'
import { verifyResidentEmail } from '@/auth/verifyResident'
import type { Resident, User } from '@/payload-types'
import config from '@/payload.config'

/**
 * Phase 1 — accounts and sign-in (LOCAL database only). Emails are not sent in tests (Payload
 * logs them); tokens are read from the database exactly as the emailed link would carry them.
 */
let payload: Payload
let admin: User
const run = `a${Date.now().toString(36)}`
const userIds: number[] = []
const residentIds: number[] = []
/** Test passwords that share nothing with the account's name or email (the password rule refuses those). */
const pw = (n: string | number) => `Mango-tree-${[...String(n)].reduce((sum, c) => sum * 31 + c.charCodeAt(0), 7) % 100000}-Aa!`

const asUser = (user: unknown) => ({ overrideAccess: false, user: user as User })
const rawUser = (id: number) => payload.db.findOne<{ id: number } & Record<string, unknown>>({ collection: 'users', where: { id: { equals: id } } })
const rawResident = (id: number) =>
  payload.db.findOne<{ id: number } & Record<string, unknown>>({ collection: 'residents', where: { id: { equals: id } } })

async function invite(data: Partial<User>) {
  const u = await payload.create({
    collection: 'users',
    data: { email: `${data.role}-${userIds.length}-${run}@test.local`, password: 'typed-by-admin-1A!', name: `Invited ${userIds.length}`, sendInvitation: true, ...data } as User,
    ...asUser(admin),
  })
  userIds.push(u.id)
  return u
}

async function register(extra: Partial<Resident> = {}) {
  const r = await payload.create({
    collection: 'residents',
    data: {
      email: `res-${residentIds.length}-${run}@test.local`,
      password: pw(`r${residentIds.length}`),
      name: `Resident ${residentIds.length}`,
      accountStatus: 'pending-verification',
      ...extra,
    } as never,
  })
  residentIds.push(r.id)
  return r
}

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  admin = await payload.create({
    collection: 'users',
    data: { email: `auth-admin-${run}@test.local`, password: pw('admin'), name: 'Auth Admin', role: 'super-admin', accountStatus: 'active' },
  })
  userIds.push(admin.id)
})

afterAll(async () => {
  for (const id of residentIds) await payload.delete({ collection: 'residents', id }).catch(() => undefined)
  for (const id of userIds.reverse()) await payload.delete({ collection: 'users', id }).catch(() => undefined)
})

describe('Staff and reporter invitations', () => {
  it('a new account is Invited with a password nobody knows, and gets a single-use, expiring link', async () => {
    const u = await invite({ role: 'staff' })
    expect(u.accountStatus).toBe('invited')
    expect((await payload.findByID({ collection: 'users', id: u.id })).invitationSentAt).toBeTruthy()
    // The password the Super Admin typed does not work.
    await expect(payload.login({ collection: 'users', data: { email: u.email, password: 'typed-by-admin-1A!' } })).rejects.toThrow()
    const raw = await rawUser(u.id)
    expect(typeof raw?.resetPasswordToken).toBe('string')
    const expires = new Date(raw!.resetPasswordExpiration as string).getTime()
    expect(expires - Date.now()).toBeGreaterThan(70 * 3600_000) // ~72 hours
    // Nothing secret is readable through the API, even by the Super Admin.
    const seen = await payload.findByID({ collection: 'users', id: u.id, ...asUser(admin) })
    for (const secret of ['password', 'hash', 'salt', 'resetPasswordToken']) expect(seen).not.toHaveProperty(secret)
  })

  it('setting the password from the link signs in and makes the account Active; the link then stops working', async () => {
    const u = await invite({ role: 'reporter', coverageLocation: 'nirna' })
    const token = (await rawUser(u.id))!.resetPasswordToken as string
    const result = await payload.resetPassword({ collection: 'users', data: { token, password: pw('mine') }, overrideAccess: true })
    expect(result.token).toBeTruthy()
    expect((await payload.findByID({ collection: 'users', id: u.id })).accountStatus).toBe('active')
    await expect(
      payload.resetPassword({ collection: 'users', data: { token, password: pw('again') }, overrideAccess: true }),
    ).rejects.toThrow()
    await expect(payload.login({ collection: 'users', data: { email: u.email, password: pw('mine') } })).resolves.toHaveProperty('token')
  })

  it('resending replaces the previous link', async () => {
    const { sendInvitation } = await import('@/auth/invitations')
    const u = await invite({ role: 'staff' })
    const first = (await rawUser(u.id))!.resetPasswordToken as string
    await sendInvitation(payload, u)
    const second = (await rawUser(u.id))!.resetPasswordToken as string
    expect(second).not.toBe(first)
    await expect(
      payload.resetPassword({ collection: 'users', data: { token: first, password: pw('old') }, overrideAccess: true }),
    ).rejects.toThrow()
  })
})

describe('Account statuses and expiry', () => {
  it('suspending signs the person out everywhere and blocks sign-in; reactivating restores access', async () => {
    const u = await payload.create({
      collection: 'users',
      data: { email: `susp-${run}@test.local`, password: pw('s'), name: 'Susp', role: 'staff', accountStatus: 'active' },
    })
    userIds.push(u.id)
    await payload.login({ collection: 'users', data: { email: u.email, password: pw('s') } })
    expect(((await rawUser(u.id))!.sessions as unknown[]).length).toBeGreaterThan(0)
    await payload.update({ collection: 'users', id: u.id, data: { accountStatus: 'suspended' }, ...asUser(admin) })
    expect(((await rawUser(u.id))!.sessions as unknown[]) ?? []).toHaveLength(0)
    await expect(payload.login({ collection: 'users', data: { email: u.email, password: pw('s') } })).rejects.toThrow(/cannot sign in/)
    await payload.update({ collection: 'users', id: u.id, data: { accountStatus: 'active' }, ...asUser(admin) })
    await expect(payload.login({ collection: 'users', data: { email: u.email, password: pw('s') } })).resolves.toHaveProperty('token')
  })

  it('an expiry date in the past stops all access at once, without changing anything else', async () => {
    const u = await payload.create({
      collection: 'users',
      data: { email: `exp-${run}@test.local`, password: pw('e'), name: 'Temp', role: 'staff', accountStatus: 'active', accessExpiresAt: new Date(Date.now() - 60_000).toISOString() },
    })
    userIds.push(u.id)
    expect(isActive(u)).toBe(false)
    await expect(payload.login({ collection: 'users', data: { email: u.email, password: pw('e') } })).rejects.toThrow(/cannot sign in/)
    // Extending the date restores access.
    const extended = await payload.update({ collection: 'users', id: u.id, data: { accessExpiresAt: new Date(Date.now() + 86_400_000).toISOString() }, ...asUser(admin) })
    expect(isActive(extended)).toBe(true)
  })

  it('people cannot change their own status or expiry date', async () => {
    const u = await payload.create({
      collection: 'users',
      data: { email: `self-${run}@test.local`, password: pw('x'), name: 'Self', role: 'staff', accountStatus: 'active', accessExpiresAt: new Date(Date.now() + 86_400_000).toISOString() },
    })
    userIds.push(u.id)
    const after = await payload.update({ collection: 'users', id: u.id, data: { accessExpiresAt: null, role: 'super-admin' }, ...asUser(u) })
    expect(after.role).toBe('staff')
    expect(after.accessExpiresAt).toBeTruthy()
  })
})

describe('Residents (separate sign-in)', () => {
  it('cannot sign in before verifying; the link activates the account once', async () => {
    const r = await register()
    await expect(payload.login({ collection: 'residents', data: { email: r.email, password: pw('r0') } })).rejects.toThrow()
    const token = (await rawResident(r.id))!._verificationToken as string
    expect(token).toBeTruthy()
    expect(await verifyResidentEmail(token)).toBe(true)
    expect((await payload.findByID({ collection: 'residents', id: r.id })).accountStatus).toBe('active')
    expect(await verifyResidentEmail(token)).toBe(false) // single use
    await expect(payload.login({ collection: 'residents', data: { email: r.email, password: pw('r0') } })).resolves.toHaveProperty('token')
  })

  it('a resident can never open the admin panel or read staff accounts', async () => {
    const r = { ...(await register({ accountStatus: 'active', _verified: true } as never)), collection: 'residents' }
    const adminAccess = payload.collections.users.config.access.admin!
    expect(await adminAccess({ req: { user: r } as never })).toBe(false)
    expect(await payload.collections.residents.config.access.admin!({ req: { user: r } as never })).toBe(false)
    await expect(payload.find({ collection: 'users', ...asUser(r) })).rejects.toThrow()
  })

  it('a resident sees and edits only their own account, and cannot change their status', async () => {
    const a = { ...(await register({ accountStatus: 'active', _verified: true } as never)), collection: 'residents' }
    const b = await register({ accountStatus: 'active', _verified: true } as never)
    const list = await payload.find({ collection: 'residents', ...asUser(a) })
    expect(list.docs.map((d) => d.id)).toEqual([a.id])
    await expect(payload.findByID({ collection: 'residents', id: b.id, ...asUser(a) })).rejects.toThrow()
    await expect(payload.update({ collection: 'residents', id: b.id, data: { name: 'x' }, ...asUser(a) })).rejects.toThrow()
    const mine = await payload.update({ collection: 'residents', id: a.id, data: { ward: 'Ward 3', accountStatus: 'suspended' }, ...asUser(a) })
    expect(mine.ward).toBe('Ward 3')
    expect(mine.accountStatus).toBe('active')
  })

  it('the public API cannot register residents (only the website form can)', async () => {
    await expect(
      payload.create({ collection: 'residents', data: { email: `api-${run}@test.local`, password: pw('api'), name: 'API' } as never, overrideAccess: false }),
    ).rejects.toThrow()
  })

  it('a suspended resident cannot sign in, and their sessions end', async () => {
    const r = await register({ accountStatus: 'active', _verified: true } as never)
    await payload.login({ collection: 'residents', data: { email: r.email, password: pw(`r${residentIds.length - 1}`) } })
    await payload.update({ collection: 'residents', id: r.id, data: { accountStatus: 'suspended' }, ...asUser(admin) })
    expect(((await rawResident(r.id))!.sessions as unknown[]) ?? []).toHaveLength(0)
    await expect(
      payload.login({ collection: 'residents', data: { email: r.email, password: pw(`r${residentIds.length - 1}`) } }),
    ).rejects.toThrow()
  })

  it('password reset: single-use link, signs out other sessions', async () => {
    const r = await register({ accountStatus: 'active', _verified: true } as never)
    const n = residentIds.length - 1
    await payload.login({ collection: 'residents', data: { email: r.email, password: pw(`r${n}`) } })
    const token = await payload.forgotPassword({ collection: 'residents', data: { email: r.email }, disableEmail: true })
    await payload.resetPassword({ collection: 'residents', data: { token, password: pw('new') }, overrideAccess: true })
    const sessions = ((await rawResident(r.id))!.sessions as unknown[]) ?? []
    expect(sessions).toHaveLength(1) // only the new sign-in
    await expect(payload.login({ collection: 'residents', data: { email: r.email, password: pw(`r${n}`) } })).rejects.toThrow()
    await expect(payload.resetPassword({ collection: 'residents', data: { token, password: pw('x') }, overrideAccess: true })).rejects.toThrow()
  })

  it('locks the account for a while after 5 wrong passwords', async () => {
    const r = await register({ accountStatus: 'active', _verified: true } as never)
    for (let i = 0; i < 5; i++) {
      await payload.login({ collection: 'residents', data: { email: r.email, password: 'wrong-password' } }).catch(() => undefined)
    }
    await expect(
      payload.login({ collection: 'residents', data: { email: r.email, password: pw(`r${residentIds.length - 1}`) } }),
    ).rejects.toThrow(/locked/i)
  })
})
