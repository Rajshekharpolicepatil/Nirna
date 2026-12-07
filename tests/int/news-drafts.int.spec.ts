import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { requestChanges, submitForReview } from '@/lib/content/review'
import type { News, User } from '@/payload-types'
import config from '@/payload.config'

/**
 * User Management milestone, Stage U3 (LOCAL database only): News uses Payload drafts. A revision of
 * a live article stays private until it is published; the editorial status keeps its meaning and
 * Payload's drafts flag follows it; Publish / Unpublish / Trash / the news import keep working;
 * authored articles take part in review and Content Management, imported ones do not.
 */
let payload: Payload
let admin: User
let n = 0
const run = `nd${Date.now().toString(36)}`
const newsIds: number[] = []
const userIds: number[] = []
const pw = (k: string | number) => `Pear-valley-${[...String(k)].reduce((sum, c) => sum * 31 + c.charCodeAt(0), 17) % 100000}-Qq!`
const as = (user: unknown) => ({ overrideAccess: false as const, user: { ...(user as object), collection: 'users' } as never })
const PUBLIC = { overrideAccess: false as const }
const base = { category: 'village', coverageLocation: 'nirna', newsOrigin: 'admin' } as const

async function user(data: Record<string, unknown> = {}) {
  const k = ++n
  const u = await payload.create({
    collection: 'users',
    data: { email: `nd-${k}-${run}@test.local`, password: pw(k), name: `Writer ${k}`, role: 'staff', accountStatus: 'active', ...data } as never,
  })
  userIds.push(u.id)
  return (await payload.findByID({ collection: 'users', id: u.id, depth: 0 })) as User
}

const newsGrant = (...actions: string[]) => ({
  module: 'news',
  viewScope: 'all',
  modifyScope: 'all',
  ...Object.fromEntries(['view', 'create', 'edit', 'publish', 'delete'].map((a) => [a, actions.includes(a)])),
})

async function article(data: Partial<News> & Record<string, unknown> = {}) {
  const doc = await payload.create({ collection: 'news', locale: 'en', data: { title: `Story ${++n} ${run}`, ...base, ...data } as never })
  newsIds.push(doc.id)
  return doc
}

const live = (id: number) => payload.find({ collection: 'news', locale: 'en', where: { id: { equals: id } }, ...PUBLIC })
const raw = (id: number) => payload.db.findOne<{ id: number; status: string; _status: string }>({ collection: 'news', where: { id: { equals: id } } })
const indexRow = async (id: number) =>
  (await payload.find({ collection: 'content-index', where: { key: { equals: `news:${id}` } }, depth: 0 })).docs[0]

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  vi.spyOn(payload, 'sendEmail').mockImplementation(async () => undefined as never)
  admin = await user({ role: 'super-admin' })
})

afterAll(async () => {
  for (const id of newsIds) await payload.delete({ collection: 'news', id, trash: true }).catch(() => undefined)
  await payload.delete({ collection: 'notifications', where: { recipientUser: { in: userIds } } }).catch(() => undefined)
  for (const id of userIds.reverse()) await payload.delete({ collection: 'users', id }).catch(() => undefined)
})

describe('A revision of a live article stays private until it is published', () => {
  it('staff without Publish save a draft revision: the live article and its status do not change; publishing is refused', async () => {
    const a = await article({ status: 'published' })
    const writer = await user({ permissions: [newsGrant('view', 'edit')] })
    await payload.update({ collection: 'news', id: a.id, locale: 'en', data: { title: `Revised ${run}` }, draft: true, ...as(writer) })
    expect((await live(a.id)).docs[0]?.title).toBe(a.title)
    expect(await raw(a.id)).toMatchObject({ status: 'published', _status: 'published' })
    // The revision is there for the editors.
    const latest = await payload.findByID({ collection: 'news', id: a.id, locale: 'en', draft: true, ...as(writer) })
    expect(latest.title).toBe(`Revised ${run}`)
    // Publishing it themselves is refused, both ways.
    await expect(payload.update({ collection: 'news', id: a.id, data: { _status: 'published' } as never, ...as(writer) })).rejects.toThrow()
    await expect(payload.update({ collection: 'news', id: a.id, data: { status: 'published' }, ...as(writer) })).rejects.toThrow()
  })

  it('submit for review → request changes → publish by the Super Admin: the revision goes live and the review is settled', async () => {
    const a = await article({ status: 'published' })
    const writer = await user({ permissions: [newsGrant('view', 'edit')] })
    await payload.update({ collection: 'news', id: a.id, locale: 'en', data: { title: `For review ${run}` }, draft: true, ...as(writer) })
    expect((await submitForReview(payload, writer as never, 'news', a.id)).ok).toBe(true)
    expect(await indexRow(a.id)).toMatchObject({ state: 'pending', isLive: true })
    expect((await requestChanges(payload, admin as never, 'news', a.id, 'Add the date.')).ok).toBe(true)
    expect(await indexRow(a.id)).toMatchObject({ state: 'changes-requested', reviewNote: 'Add the date.' })
    await payload.update({ collection: 'news', id: a.id, locale: 'en', data: { title: `Final ${run}` }, draft: true, ...as(writer) })
    expect((await submitForReview(payload, writer as never, 'news', a.id)).ok).toBe(true)
    expect((await live(a.id)).docs[0]?.title).toBe(a.title)
    // The Super Admin publishes (Payload's Publish button).
    await payload.update({ collection: 'news', id: a.id, locale: 'en', data: { _status: 'published' } as never, ...as(admin) })
    expect((await live(a.id)).docs[0]?.title).toBe(`Final ${run}`)
    expect(await raw(a.id)).toMatchObject({ status: 'published', _status: 'published' })
    expect(await indexRow(a.id)).toMatchObject({ state: 'published', isLive: true })
  })
})

describe('The editorial status keeps its meaning; the drafts flag follows it', () => {
  it('Publish and Unpublish buttons set the status; unpublished articles are not public', async () => {
    const a = await article({ status: 'draft' })
    expect(await raw(a.id)).toMatchObject({ status: 'draft', _status: 'draft' })
    await payload.update({ collection: 'news', id: a.id, data: { _status: 'published' } as never, ...as(admin) })
    expect(await raw(a.id)).toMatchObject({ status: 'published', _status: 'published' })
    expect((await live(a.id)).totalDocs).toBe(1)
    await payload.update({ collection: 'news', id: a.id, data: { _status: 'draft' } as never, ...as(admin) })
    expect(await raw(a.id)).toMatchObject({ status: 'unpublished', _status: 'draft' })
    expect((await live(a.id)).totalDocs).toBe(0)
  })

  it('setting the status directly (the import, older tools) keeps working and moves the drafts flag', async () => {
    const imported = await article({
      status: 'pending-review',
      newsOrigin: 'external_api',
      sourceName: `Feed ${run}`,
      sourceUrl: `https://example.test/${run}`,
      coverageLocation: 'india',
    })
    expect(await raw(imported.id)).toMatchObject({ status: 'pending-review', _status: 'draft' })
    // Imported news is not managed in Content Management (it has its own approval).
    expect(await indexRow(imported.id)).toBeUndefined()
    await payload.update({ collection: 'news', id: imported.id, data: { status: 'published' } })
    expect(await raw(imported.id)).toMatchObject({ status: 'published', _status: 'published' })
    expect(await indexRow(imported.id)).toBeUndefined()
  })

  it('the Trash still sets "deleted", and restoring makes the article unpublished (not live)', async () => {
    const a = await article({ status: 'published' })
    await payload.update({ collection: 'news', id: a.id, data: { deletedAt: new Date().toISOString() }, ...as(admin) })
    expect(await raw(a.id)).toMatchObject({ status: 'deleted', _status: 'draft' })
    await payload.update({ collection: 'news', id: a.id, data: { deletedAt: null }, trash: true, ...as(admin) })
    expect(await raw(a.id)).toMatchObject({ status: 'unpublished', _status: 'draft' })
    expect((await live(a.id)).totalDocs).toBe(0)
  })

  it('a reporter still saves drafts and publishes their own article', async () => {
    const reporter = await user({ role: 'reporter', coverageLocation: 'nirna' })
    const own = await payload.create({
      collection: 'news',
      locale: 'en',
      data: { title: `Reporter story ${run}`, category: 'village', coverageLocation: 'nirna' } as never,
      draft: true,
      ...as(reporter),
    })
    newsIds.push(own.id)
    expect(await raw(own.id)).toMatchObject({ status: 'draft', _status: 'draft' })
    await payload.update({ collection: 'news', id: own.id, data: { _status: 'published' } as never, ...as(reporter) })
    expect(await raw(own.id)).toMatchObject({ status: 'published', _status: 'published' })
    expect((await live(own.id)).totalDocs).toBe(1)
  })
})
