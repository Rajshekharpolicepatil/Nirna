import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import {
  BULK_PASSWORD_MESSAGE,
  CURRENT_PASSWORD_MESSAGE,
  matchesStoredPassword,
  PASSWORD_RULE_MESSAGES,
} from '@/auth/passwordPolicy'
import type { User } from '@/payload-types'
import config from '@/payload.config'

/**
 * Phase 1, K2: the same password rule for every account and every path (create, update, reset
 * link, API), and the current password for changing your own (LOCAL test database).
 */
let payload: Payload
const run = `pp${Date.now().toString(36)}`
const ids = { users: [] as number[], residents: [] as number[] }
const STRONG = `Monsoon river ${run}`
const WEAK = ['abc', 'password1', '12345678', 'aaaaaaaa']

let superAdmin: User

const asUser = (u: { id: number; collection?: string }) => ({ ...u, collection: 'users' }) as never

async function makeUser(role: 'super-admin' | 'staff' | 'reporter', tag: string) {
  const u = await payload.create({
    collection: 'users',
    data: {
      email: `pp-${tag}-${run}@test.local`,
      password: STRONG,
      name: `Policy ${tag}`,
      role,
      accountStatus: 'active',
      ...(role === 'reporter' ? { coverageLocation: 'nirna' } : {}),
    } as never,
  })
  ids.users.push(u.id)
  // Invited accounts get a random password on creation; give each a known one (Super Admin action).
  await payload.update({ collection: 'users', id: u.id, data: { password: STRONG, accountStatus: 'active' } as never })
  return u
}

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  superAdmin = await makeUser('super-admin', 'sa')
})

afterAll(async () => {
  for (const id of ids.users) await payload.delete({ collection: 'users', id }).catch(() => undefined)
  for (const id of ids.residents) await payload.delete({ collection: 'residents', id }).catch(() => undefined)
})

describe('Checking a current password without signing in', () => {
  it('matches what Payload stored, and nothing else', async () => {
    const raw = await payload.db.findOne<{ id: number; hash?: string; salt?: string }>({ collection: 'users', where: { id: { equals: superAdmin.id } } })
    expect(await matchesStoredPassword(raw!, STRONG)).toBe(true)
    expect(await matchesStoredPassword(raw!, `${STRONG}!`)).toBe(false)
    expect(await matchesStoredPassword({ hash: 'unknown-format:00', salt: 'x' }, STRONG)).toBe(false)
  })
})

describe('Every admin role gets the same password rule', () => {
  for (const role of ['super-admin', 'staff', 'reporter'] as const) {
    it(`${role}: weak passwords are refused on create and update, with a clear message`, async () => {
      for (const weak of WEAK) {
        await expect(
          payload.create({
            collection: 'users',
            data: { email: `pp-weak-${role}-${run}@test.local`, password: weak, name: 'Weak One', role, accountStatus: 'active', coverageLocation: 'nirna' } as never,
          }),
        ).rejects.toThrow(/password/i)
      }
      const u = await makeUser(role, `${role}-upd`)
      // A Super Admin setting someone else's password: the rule applies, no current password needed.
      const err = await payload
        .update({ collection: 'users', id: u.id, data: { password: 'qwerty12' } as never, overrideAccess: false, user: asUser(superAdmin) })
        .catch((e: unknown) => e as Error)
      expect(err).toBeInstanceOf(Error)
      expect(JSON.stringify((err as { data?: unknown }).data ?? '')).not.toContain('qwerty12')
      await expect(
        payload.update({ collection: 'users', id: u.id, data: { password: `Another ${STRONG}` } as never, overrideAccess: false, user: asUser(superAdmin) }),
      ).resolves.toBeTruthy()
    })
  }

  it('a password containing your own email name is refused', async () => {
    const u = await makeUser('staff', 'ident')
    await expect(
      payload.update({ collection: 'users', id: u.id, data: { password: `x pp-ident-${run} x` } as never }),
    ).rejects.toThrow()
  })
})

describe('Changing your own password needs the current one', () => {
  it('refused without it or with a wrong one; accepted with the right one', async () => {
    const me = await makeUser('staff', 'self')
    const change = (extra: Record<string, unknown>) =>
      payload.update({
        collection: 'users',
        id: me.id,
        data: { password: `New ${STRONG}`, ...extra } as never,
        overrideAccess: false,
        user: asUser(me),
      })
    await expect(change({})).rejects.toThrow()
    await expect(change({ currentPassword: 'not it at all' })).rejects.toThrow()
    const changed = await change({ currentPassword: STRONG })
    // The typed current password is never stored or sent back.
    expect(JSON.stringify(changed)).not.toContain(STRONG)
    expect((changed as { currentPassword?: unknown }).currentPassword ?? null).toBeNull()
    // The stored password really changed.
    const raw = await payload.db.findOne<{ id: number; hash?: string; salt?: string }>({ collection: 'users', where: { id: { equals: me.id } } })
    expect(await matchesStoredPassword(raw!, `New ${STRONG}`)).toBe(true)
  })

  it('the error names the current-password field', async () => {
    const me = await makeUser('reporter', 'msg')
    const err = (await payload
      .update({ collection: 'users', id: me.id, data: { password: `New ${STRONG}` } as never, overrideAccess: false, user: asUser(me) })
      .catch((e: unknown) => e)) as { data?: { errors?: { path: string; message: string }[] } }
    expect(err.data?.errors?.[0]).toMatchObject({ path: 'currentPassword', message: CURRENT_PASSWORD_MESSAGE })
  })
})

describe('Reset and invitation links use the same rule', () => {
  it('a weak password through a reset link is refused; a strong one works', async () => {
    const u = await makeUser('reporter', 'reset')
    const token = await payload.forgotPassword({ collection: 'users', data: { email: u.email }, disableEmail: true })
    for (const weak of WEAK) {
      await expect(payload.resetPassword({ collection: 'users', data: { token: token!, password: weak }, overrideAccess: true })).rejects.toThrow()
    }
    await expect(
      payload.resetPassword({ collection: 'users', data: { token: token!, password: STRONG }, overrideAccess: true }),
    ).resolves.toBeTruthy()
  })
})

describe('Residents and the website forms', () => {
  it('the website form (already checked the current password) changes it without asking again; weak ones refused', async () => {
    const r = await payload.create({
      collection: 'residents',
      data: { email: `pp-res-${run}@test.local`, password: STRONG, name: 'Policy Resident', accountStatus: 'active', _verified: true } as never,
      disableVerificationEmail: true,
    })
    ids.residents.push(r.id)
    const asResident = { ...r, collection: 'residents' } as never
    const viaForm = (password: string) =>
      payload.update({ collection: 'residents', id: r.id, data: { password } as never, overrideAccess: false, user: asResident, context: { accountFormVerified: true } })
    await expect(viaForm('password1')).rejects.toThrow()
    await expect(viaForm(`Fresh ${STRONG}`)).resolves.toBeTruthy()
  })

  it('a resident cannot weaken their password by registering through the API with a short one', async () => {
    await expect(
      payload.create({
        collection: 'residents',
        data: { email: `pp-res-weak-${run}@test.local`, password: 'abc', name: 'Weak Resident', accountStatus: 'active' } as never,
        disableVerificationEmail: true,
      }),
    ).rejects.toThrow()
  })
})

describe('No bulk password changes', () => {
  it('setting a password on many accounts at once is refused', async () => {
    const err = (await payload
      .update({ collection: 'users', where: { email: { like: `pp-%-${run}` } }, data: { password: STRONG } as never })
      .catch((e: unknown) => e)) as { data?: { errors?: { message: string }[] } }
    expect(err.data?.errors?.[0]?.message).toBe(BULK_PASSWORD_MESSAGE)
    expect(PASSWORD_RULE_MESSAGES.passwordTooShort).toMatch(/8/)
  })
})

describe('Invited admin accounts: the temporary password is a throwaway, the real one is checked', () => {
  it('a Super Admin may type any temporary password; it is never stored', async () => {
    for (const role of ['staff', 'reporter'] as const) {
      const invited = await payload.create({
        collection: 'users',
        data: { email: `pp-inv-${role}-${run}@test.local`, password: 'abc', name: 'Invited Person', role, coverageLocation: 'nirna', sendInvitation: true } as never,
        overrideAccess: false,
        user: asUser(superAdmin),
      })
      ids.users.push(invited.id)
      expect(invited.accountStatus, role).toBe('invited')
      const raw = await payload.db.findOne<{ id: number; hash?: string; salt?: string }>({ collection: 'users', where: { id: { equals: invited.id } } })
      expect(await matchesStoredPassword(raw!, 'abc'), role).toBe(false) // replaced by a random secret
    }
  })

  it('the password the invited person sets from the link must meet the full rule', async () => {
    const invited = await payload.create({
      collection: 'users',
      data: { email: `pp-inv-set-${run}@test.local`, password: 'x1', name: 'Invited Setter', role: 'staff', sendInvitation: true } as never,
      overrideAccess: false,
      user: asUser(superAdmin),
    })
    ids.users.push(invited.id)
    // The invitation email carries a reset token; the same operation sets the password.
    const token = await payload.forgotPassword({ collection: 'users', data: { email: invited.email }, disableEmail: true })
    for (const weak of [...WEAK, 'invited setter 1']) {
      await expect(payload.resetPassword({ collection: 'users', data: { token: token!, password: weak }, overrideAccess: true }), weak).rejects.toThrow()
    }
    await expect(payload.resetPassword({ collection: 'users', data: { token: token!, password: STRONG }, overrideAccess: true })).resolves.toBeTruthy()
    const raw = await payload.db.findOne<{ id: number; hash?: string; salt?: string }>({ collection: 'users', where: { id: { equals: invited.id } } })
    expect(await matchesStoredPassword(raw!, STRONG)).toBe(true)
  })

  it('the exemption covers nothing else: no signed-in creator, residents and non-Super Admins still face the rule', async () => {
    // A server script (no one signed in) keeps the password it sets, so it is checked.
    await expect(
      payload.create({ collection: 'users', data: { email: `pp-script-${run}@test.local`, password: 'abc', name: 'Script Made', role: 'staff', accountStatus: 'active' } as never }),
    ).rejects.toThrow(/password/i)
    // A staff member may not create accounts at all, weak password or strong.
    const staff = await makeUser('staff', 'nocreate')
    await expect(
      payload.create({ collection: 'users', data: { email: `pp-bystaff-${run}@test.local`, password: 'abc', name: 'By Staff', role: 'staff' } as never, overrideAccess: false, user: asUser(staff) }),
    ).rejects.toThrow()
    // Residents are never invitations, even when someone is signed in.
    await expect(
      payload.create({
        collection: 'residents',
        data: { email: `pp-res-inv-${run}@test.local`, password: 'abc', name: 'Resident Weak', accountStatus: 'active' } as never,
        disableVerificationEmail: true,
        overrideAccess: false,
        user: asUser(superAdmin),
      }),
    ).rejects.toThrow(/password/i)
    // A Super Admin changing an existing account's password still meets the rule.
    await expect(payload.update({ collection: 'users', id: staff.id, data: { password: 'abc' } as never, overrideAccess: false, user: asUser(superAdmin) })).rejects.toThrow()
  })
})
