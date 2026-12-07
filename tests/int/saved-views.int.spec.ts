import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { User } from '@/payload-types'
import config from '@/payload.config'

/**
 * Saved list views (Payload query presets): the Super Admin shares them; people who work with News
 * see the shared News views and may keep private ones of their own (LOCAL database only).
 */
let payload: Payload
let admin: User
let reporter: User
let staffNoNews: User
const run = `sv${Date.now().toString(36)}`
const ids = { users: [] as number[], presets: [] as number[] }
const as = (user: User) => ({ overrideAccess: false as const, user })
const everyone = { constraint: 'everyone' as const }

async function user(data: Partial<User>) {
  const n = ids.users.length
  const u = await payload.create({
    collection: 'users',
    data: { email: `sv-${n}-${run}@test.local`, password: `pw-${run}-${n}!Aa`, name: `SV ${n}`, accountStatus: 'active', ...data } as User,
  })
  ids.users.push(u.id)
  return u
}

async function preset(data: Record<string, unknown>, who?: User) {
  const p = await payload.create({
    collection: 'payload-query-presets',
    data: { isShared: true, access: { read: everyone, update: everyone, delete: everyone }, where: {}, columns: [], ...data } as never,
    ...(who ? as(who) : {}),
  })
  ids.presets.push(p.id as number)
  return p
}

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  admin = await user({ role: 'super-admin' })
  reporter = await user({ role: 'reporter', coverageLocation: 'nirna' } as never)
  staffNoNews = await user({ role: 'staff', permissions: [{ module: 'events', viewScope: 'all', modifyScope: 'all', view: true }] } as never)
})

afterAll(async () => {
  for (const id of ids.presets) await payload.delete({ collection: 'payload-query-presets', id }).catch(() => undefined)
  for (const id of ids.users.reverse()) await payload.delete({ collection: 'users', id }).catch(() => undefined)
})

describe('Saved list views', () => {
  it('News users see the shared News views only; other staff are refused', async () => {
    const news = await preset({ title: `News view ${run}`, relatedCollection: 'news' }, admin)
    const users = await preset({ title: `Users view ${run}`, relatedCollection: 'users' }, admin)
    const seen = async (who: User) =>
      (await payload.find({ collection: 'payload-query-presets', where: { title: { like: run } }, limit: 50, ...as(who) })).docs.map((d) => d.id)
    expect(await seen(admin)).toEqual(expect.arrayContaining([news.id, users.id]))
    expect(await seen(reporter)).toEqual([news.id])
    await expect(seen(staffNoNews)).rejects.toThrow()
  })

  it('a reporter keeps a private News view, but cannot share one or change a shared one', async () => {
    const shared = await preset({ title: `Shared ${run}`, relatedCollection: 'news' }, admin)
    const mine = await payload.create({
      collection: 'payload-query-presets',
      data: { title: `Mine ${run}`, relatedCollection: 'news', isShared: false, where: {}, columns: [] } as never,
      ...as(reporter),
    })
    ids.presets.push(mine.id as number)
    expect(mine.access?.read?.constraint).toBe('onlyMe')
    // Own view: may rename and delete it.
    await payload.update({ collection: 'payload-query-presets', id: mine.id, data: { title: `Mine renamed ${run}` }, ...as(reporter) })
    // Sharing with everyone is for the Super Admin.
    await expect(
      payload.create({
        collection: 'payload-query-presets',
        data: { title: `Leak ${run}`, relatedCollection: 'news', isShared: true, access: { read: everyone, update: everyone, delete: everyone }, where: {}, columns: [] } as never,
        ...as(reporter),
      }),
    ).rejects.toThrow()
    // Views of other lists: no.
    await expect(
      payload.create({
        collection: 'payload-query-presets',
        data: { title: `Users ${run}`, relatedCollection: 'users', isShared: false, where: {}, columns: [] } as never,
        ...as(reporter),
      }),
    ).rejects.toThrow()
    // A shared view stays as the Super Admin made it.
    await expect(
      payload.update({ collection: 'payload-query-presets', id: shared.id, data: { title: 'Changed' }, ...as(reporter) }),
    ).rejects.toThrow()
    await expect(payload.delete({ collection: 'payload-query-presets', id: shared.id, ...as(reporter) })).rejects.toThrow()
    await payload.delete({ collection: 'payload-query-presets', id: mine.id, ...as(reporter) })
  })
})
