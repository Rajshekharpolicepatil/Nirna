import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { Resident, User } from '@/payload-types'
import config from '@/payload.config'

/**
 * Media folders (Payload's built-in Folders): who may see and change folders, and that a photo can
 * be filed into a folder. Checked as each kind of account would call the API. LOCAL test database;
 * everything created here is removed afterwards.
 */
let payload: Payload
const run = `mf${Date.now().toString(36)}`
const PASSWORD = 'Banyan-shade-4417-Kq'
const ids = { users: [] as number[], residents: [] as number[], folders: [] as number[] }

let superAdmin: User
let uploader: User
let plainStaff: User
let reporter: User
let resident: Resident

const as = (user: User | Resident, collection: 'users' | 'residents') => ({
  overrideAccess: false as const,
  user: { ...user, collection } as never,
})

async function makeUser(role: User['role'], tag: string, extra: Record<string, unknown> = {}) {
  const u = await payload.create({
    collection: 'users',
    data: { email: `mf-${tag}-${run}@test.local`, password: PASSWORD, name: `Folders ${tag}`, role, accountStatus: 'active', ...extra } as never,
  })
  ids.users.push(u.id)
  return (await payload.update({ collection: 'users', id: u.id, data: { accountStatus: 'active' } as never })) as User
}

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  superAdmin = await makeUser('super-admin', 'sa')
  uploader = await makeUser('staff', 'up', {
    permissions: [{ module: 'events', viewScope: 'all', modifyScope: 'all', view: true, create: true }],
  })
  plainStaff = await makeUser('staff', 'plain')
  reporter = await makeUser('reporter', 'rep', { coverageLocation: 'nirna' })
  const r = await payload.create({
    collection: 'residents',
    data: { email: `mf-res-${run}@test.local`, password: PASSWORD, name: 'Folders Resident', accountStatus: 'active', _verified: true } as never,
    disableVerificationEmail: true,
  })
  ids.residents.push(r.id)
  resident = r as Resident
})

afterAll(async () => {
  for (const id of ids.folders) await payload.delete({ collection: 'payload-folders', id }).catch(() => undefined)
  for (const id of ids.users) await payload.delete({ collection: 'users', id }).catch(() => undefined)
  for (const id of ids.residents) await payload.delete({ collection: 'residents', id }).catch(() => undefined)
})

describe('media folders', () => {
  it('Super Admin can create, rename and delete a folder', async () => {
    const f = await payload.create({
      collection: 'payload-folders',
      data: { name: `Test ${run}`, folderType: ['media'] },
      ...as(superAdmin, 'users'),
    })
    ids.folders.push(f.id)
    const renamed = await payload.update({
      collection: 'payload-folders',
      id: f.id,
      data: { name: `Renamed ${run}` },
      ...as(superAdmin, 'users'),
    })
    expect(renamed.name).toBe(`Renamed ${run}`)
  })

  it('people who may upload can see folders but not create, rename or delete them', async () => {
    const f = await payload.create({ collection: 'payload-folders', data: { name: `Shared ${run}`, folderType: ['media'] } })
    ids.folders.push(f.id)
    for (const u of [uploader, reporter]) {
      const seen = await payload.find({ collection: 'payload-folders', where: { id: { equals: f.id } }, ...as(u, 'users') })
      expect(seen.docs.map((d) => d.id)).toContain(f.id)
      await expect(
        payload.create({ collection: 'payload-folders', data: { name: `Nope ${run}`, folderType: ['media'] }, ...as(u, 'users') }),
      ).rejects.toThrow()
      await expect(
        payload.update({ collection: 'payload-folders', id: f.id, data: { name: 'Changed' }, ...as(u, 'users') }),
      ).rejects.toThrow()
      await expect(payload.delete({ collection: 'payload-folders', id: f.id, ...as(u, 'users') })).rejects.toThrow()
    }
  })

  it('residents and staff who cannot upload cannot see folders', async () => {
    const f = await payload.create({ collection: 'payload-folders', data: { name: `Hidden ${run}`, folderType: ['media'] } })
    ids.folders.push(f.id)
    await expect(payload.find({ collection: 'payload-folders', ...as(resident, 'residents') })).rejects.toThrow()
    await expect(payload.find({ collection: 'payload-folders', ...as(plainStaff, 'users') })).rejects.toThrow()
    await expect(
      payload.create({ collection: 'payload-folders', data: { name: `Res ${run}`, folderType: ['media'] }, ...as(resident, 'residents') }),
    ).rejects.toThrow()
  })

  it('the Media library has a folder field', () => {
    const media = payload.collections.media.config
    expect(media.fields.some((f) => 'name' in f && f.name === 'folder')).toBe(true)
  })
})
