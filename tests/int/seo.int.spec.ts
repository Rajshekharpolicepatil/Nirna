import { createLocalReq, getPayload, type Payload, type PayloadRequest } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { Resident, User } from '@/payload-types'
import config from '@/payload.config'

/**
 * The Payload SEO plugin's "Auto-generate" endpoints (/api/plugin-seo/generate-*), called through
 * their real handlers: only a signed-in admin account that may see (or create) the record gets
 * an answer. LOCAL database only.
 */
let payload: Payload
const run = `seo${Date.now().toString(36)}`
const ids = { users: [] as number[], residents: [] as number[], places: [] as number[] }
let admin: User
let staffNoPlaces: User
let resident: Resident & { collection: 'residents' }
let placeId = 0

const handler = (what: 'title' | 'description' | 'image' | 'url') => {
  const endpoint = (payload.config.endpoints || []).find((e) => e.path === `/plugin-seo/generate-${what}`)
  if (!endpoint) throw new Error(`No endpoint for generate-${what}`)
  return endpoint.handler
}

/** Calls an endpoint as `user` (or nobody) with a JSON body, like the admin's button does. */
async function call(what: 'title' | 'description' | 'image' | 'url', user: unknown, body: Record<string, unknown>) {
  const req = (await createLocalReq({ user: (user ?? undefined) as never }, payload)) as PayloadRequest
  req.json = async () => body
  return handler(what)(req)
}

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  const user = async (data: Partial<User>) => {
    const u = await payload.create({
      collection: 'users',
      data: { email: `${run}-${ids.users.length}@test.local`, password: `pw-${run}!Aa1`, name: 'SEO test', accountStatus: 'active', ...data } as User,
    })
    ids.users.push(u.id)
    return u
  }
  admin = await user({ role: 'super-admin' })
  staffNoPlaces = await user({ role: 'staff', permissions: [{ module: 'events', viewScope: 'all', modifyScope: 'all', view: true }] } as never)
  const r = await payload.create({
    collection: 'residents',
    data: { email: `${run}-r@test.local`, password: `pw-${run}!Aa1`, name: 'SEO resident', accountStatus: 'active', _verified: true } as never,
  })
  ids.residents.push(r.id)
  resident = { ...(r as Resident), collection: 'residents' }
  const place = await payload.create({
    collection: 'places',
    locale: 'en',
    draft: true,
    data: { name: `SEO Temple ${run}`, category: 'temple', slug: `seo-temple-${run}`, summary: 'An old temple near the lake.' } as never,
  })
  ids.places.push(place.id)
  placeId = place.id
})

afterAll(async () => {
  for (const id of ids.places) await payload.delete({ collection: 'places', id }).catch(() => undefined)
  for (const id of ids.residents) await payload.delete({ collection: 'residents', id }).catch(() => undefined)
  for (const id of ids.users) await payload.delete({ collection: 'users', id }).catch(() => undefined)
})

describe('Auto-generate endpoints', () => {
  const body = () => ({
    collectionSlug: 'places',
    id: placeId,
    locale: 'en',
    doc: { id: placeId, name: `SEO Temple ${run}`, category: 'temple', slug: `seo-temple-${run}`, summary: 'An old temple near the lake.' },
  })

  it('the Super Admin gets the generated title, description and address', async () => {
    const title = await (await call('title', admin, body())).json()
    expect(title.result).toContain(`SEO Temple ${run}`)
    const description = await (await call('description', admin, body())).json()
    expect(description.result).toBe('An old temple near the lake.')
    const url = await (await call('url', admin, body())).json()
    expect(url.result).toMatch(new RegExp(`/en/places/temples/seo-temple-${run}$`))
  })

  it('nobody signed in, a resident, and staff without Places access are refused', async () => {
    await expect(call('title', null, body())).rejects.toMatchObject({ status: 401 })
    // Residents may never use the admin: Payload's admin-access check refuses them (401).
    await expect(call('title', resident, body())).rejects.toMatchObject({ status: 401 })
    await expect(call('description', staffNoPlaces, body())).rejects.toMatchObject({ status: 403 })
    // …also for a new record they could not create.
    await expect(call('title', staffNoPlaces, { ...body(), id: undefined, doc: { name: 'x' } })).rejects.toMatchObject({
      status: 403,
    })
  })

  it('only public-page collections are answered (no account or audit data)', async () => {
    await expect(
      call('title', admin, { collectionSlug: 'users', id: admin.id, doc: { id: admin.id }, locale: 'en' }),
    ).rejects.toMatchObject({ status: 403 })
  })
})
