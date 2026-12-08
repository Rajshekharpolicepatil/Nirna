import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { User } from '@/payload-types'
import config from '@/payload.config'

/**
 * First and last names on administrative and resident accounts, and the residents' mobile number:
 * saved, read back and kept; accounts made before these fields existed keep working.
 * LOCAL Docker database only.
 */
let payload: Payload
const run = `uf${Date.now().toString(36)}`
const created: number[] = []
const residents: number[] = []
let boss: User

const make = async (data: Record<string, unknown>) => {
  const u = (await payload.create({
    collection: 'users',
    data: { email: `${run}-${created.length}@test.local`, password: `Mango-tree-${created.length}-Aa!`, accountStatus: 'active', ...data } as never,
  })) as User
  created.push(u.id)
  return u
}

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  boss = await make({ name: 'Field', lastName: 'Boss', role: 'super-admin' })
})

afterAll(async () => {
  for (const id of residents) await payload.delete({ collection: 'residents', id }).catch(() => undefined)
  for (const id of created) await payload.update({ collection: 'users', id, data: { accountStatus: 'deactivated' } }).catch(() => undefined)
  for (const id of created.reverse()) await payload.delete({ collection: 'users', id }).catch(() => undefined)
})

describe('Administrative accounts: Name and Last Name', () => {
  it('are saved by the Super Admin and read back', async () => {
    const u = await payload.create({
      collection: 'users',
      data: { email: `${run}-staff@test.local`, password: 'Mango-orchard-44!Zx', name: 'Lakshmi', lastName: 'Patil', role: 'staff' } as never,
      overrideAccess: false,
      user: boss,
      context: { skipInvitation: true },
    })
    created.push(u.id)
    const back = await payload.findByID({ collection: 'users', id: u.id, depth: 0, overrideAccess: false, user: boss })
    expect(back).toMatchObject({ name: 'Lakshmi', lastName: 'Patil' })
    expect(back).not.toHaveProperty('mobile')
  })

  it('an account made before Last Name existed still saves (status change) without it', async () => {
    const old = await make({ name: 'Old Account', role: 'staff' })
    const updated = await payload.update({
      collection: 'users',
      id: old.id,
      data: { accountStatus: 'suspended', statusChange: { reason: 'Test' } } as never,
      overrideAccess: false,
      user: boss,
    })
    expect(updated.accountStatus).toBe('suspended')
    expect(updated.lastName ?? null).toBeNull()
  })

  it('once filled, Last Name cannot be emptied', async () => {
    await expect(payload.update({ collection: 'users', id: boss.id, data: { lastName: '' }, overrideAccess: false, user: boss })).rejects.toThrow()
    expect(await payload.findByID({ collection: 'users', id: boss.id, depth: 0 })).toMatchObject({ lastName: 'Boss' })
  })
})

describe('Resident accounts: First name, Last name, Mobile number', () => {
  it('are stored on the resident', async () => {
    const r = await payload.create({
      collection: 'residents',
      data: { email: `${run}-res@test.local`, password: 'Green fields 2026', name: 'Ravi', lastName: 'K', mobile: '+919845012345', accountStatus: 'active', _verified: true, preferredLanguage: 'en' } as never,
      disableVerificationEmail: true,
    })
    residents.push(r.id)
    expect(await payload.findByID({ collection: 'residents', id: r.id, depth: 0 })).toMatchObject({ name: 'Ravi', lastName: 'K', mobile: '+919845012345' })
  })

  it('a resident who registered before (no last name or mobile) can still be updated', async () => {
    const r = await payload.create({
      collection: 'residents',
      data: { email: `${run}-old-res@test.local`, password: 'Green fields 2026', name: 'Old Resident', accountStatus: 'active', _verified: true, preferredLanguage: 'en' } as never,
      disableVerificationEmail: true,
    })
    residents.push(r.id)
    const updated = await payload.update({ collection: 'residents', id: r.id, data: { ward: 'Ward 3' }, overrideAccess: false, user: boss })
    expect(updated).toMatchObject({ ward: 'Ward 3' })
    expect(updated.mobile ?? null).toBeNull()
  })

  it('once given, a resident’s mobile number cannot be removed in the admin', async () => {
    await expect(payload.update({ collection: 'residents', id: residents[0], data: { mobile: '' }, overrideAccess: false, user: boss })).rejects.toThrow()
  })
})

describe('JioAICloud', () => {
  it('is registered after the admin navigation links', async () => {
    expect((await config).admin.components?.afterNavLinks).toContain('/components/admin/JioAICloudLink#JioAICloudLink')
  })
})
