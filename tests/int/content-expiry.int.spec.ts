import { getPayload, type CollectionSlug, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { runContentExpiry, TRASH_DAYS } from '@/lib/content/expiry'
import config from '@/payload.config'

/**
 * Content expiry (December 2026): Village Updates, Events and Announcements whose optional expiry
 * date and time has passed are off the public site at once and move to the Trash on the daily run;
 * anything in the Trash for 30 days is deleted for good; nothing else is touched. LOCAL test database; everything created here is removed afterwards.
 */
let payload: Payload
const run = `ce${Date.now().toString(36)}`
const DAY = 24 * 60 * 60 * 1000
const now = new Date()
const ago = (days: number) => new Date(now.getTime() - days * DAY).toISOString()
const ahead = (days: number) => new Date(now.getTime() + days * DAY).toISOString()
const made: { slug: CollectionSlug; id: number }[] = []

const ctx = { disableRevalidate: true }
async function make(slug: CollectionSlug, data: Record<string, unknown>) {
  const doc = await payload.create({ collection: slug, data: data as never, overrideAccess: true, context: ctx })
  made.push({ slug, id: doc.id as number })
  return doc.id as number
}
const news = (title: string, extra: Record<string, unknown> = {}) =>
  make('news', { title: `${title} ${run}`, newsOrigin: 'admin', sourceType: 'official-announcement', category: 'other', status: 'published', _status: 'published', ...extra })
const event = (name: string, startDate: string, endDate?: string, expiresAt?: string) =>
  make('events', { name: `${name} ${run}`, startDate, endDate, expiresAt, _status: 'published' })
const announcement = (title: string, expiresAt?: string) => make('announcements', { title: `${title} ${run}`, category: 'general', expiresAt, _status: 'draft' }) // draft: no resident notices are sent

const state = async (slug: CollectionSlug, id: number) => {
  const doc = (await payload.findByID({ collection: slug, id, trash: true, depth: 0, overrideAccess: true, disableErrors: true })) as { deletedAt?: string | null; status?: string } | null
  return doc ? (doc.deletedAt ? 'trashed' : 'live') : 'gone'
}

const ids: Record<string, number> = {}

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  ids.newsExpired = await news('Expired update', { expiresAt: ago(1) })
  ids.newsFuture = await news('Future update', { expiresAt: ahead(5) })
  ids.newsNoDate = await news('Undated update')
  ids.eventExpired = await event('Expired event', ago(3), ago(2), ago(1))
  ids.eventEndedKept = await event('Ended event without expiry (kept, like the Jatra)', ago(3), ago(2))
  ids.eventFuture = await event('Event expiring later', ago(1), ahead(1), ahead(2))
  ids.annExpired = await announcement('Expired notice', ago(1))
  ids.annLive = await announcement('Live notice', ahead(3))
  ids.annNoExpiry = await announcement('Standing notice')
  // Already in the Trash: one for longer than TRASH_DAYS, one recently.
  ids.oldTrash = await event('Old trashed event', ahead(10))
  await payload.update({ collection: 'events', id: ids.oldTrash, data: { deletedAt: ago(TRASH_DAYS + 1) } as never, overrideAccess: true, context: ctx })
  ids.newTrash = await news('Recently trashed update')
  await payload.update({ collection: 'news', id: ids.newTrash, data: { deletedAt: ago(TRASH_DAYS - 1) } as never, overrideAccess: true, context: ctx })
})

afterAll(async () => {
  for (const { slug, id } of made.reverse()) {
    await payload.delete({ collection: slug, id, trash: true, overrideAccess: true, context: ctx }).catch(() => null)
  }
})

const publicCount = async (slug: 'news' | 'events', id: number) =>
  (await payload.find({ collection: slug, where: { id: { equals: id } }, overrideAccess: false, depth: 0 })).totalDocs

describe('Content expiry', () => {
  it('hides expired items from the public at their time, before the daily run', async () => {
    expect(await publicCount('news', ids.newsExpired)).toBe(0)
    expect(await publicCount('news', ids.newsFuture)).toBe(1)
    expect(await publicCount('news', ids.newsNoDate)).toBe(1)
    expect(await publicCount('events', ids.eventExpired)).toBe(0)
    expect(await publicCount('events', ids.eventEndedKept)).toBe(1)
    expect(await publicCount('events', ids.eventFuture)).toBe(1)
  })

  it('moves expired content to the Trash and deletes old Trash, leaving everything else', async () => {
    const result = await runContentExpiry(payload, now)
    expect(result.failed).toBe(0)

    expect(await state('news', ids.newsExpired)).toBe('trashed')
    expect(await state('news', ids.newsFuture)).toBe('live')
    expect(await state('news', ids.newsNoDate)).toBe('live')
    expect(await state('events', ids.eventExpired)).toBe('trashed')
    expect(await state('events', ids.eventEndedKept)).toBe('live')
    expect(await state('events', ids.eventFuture)).toBe('live')
    expect(await state('announcements', ids.annExpired)).toBe('trashed')
    expect(await state('announcements', ids.annLive)).toBe('live')
    expect(await state('announcements', ids.annNoExpiry)).toBe('live')

    expect(await state('events', ids.oldTrash)).toBe('gone')
    expect(await state('news', ids.newTrash)).toBe('trashed')
  })

  it('keeps a trashed Village Update in step: status "deleted", and off the public site', async () => {
    const doc = (await payload.findByID({ collection: 'news', id: ids.newsExpired, trash: true, depth: 0, overrideAccess: true })) as { status: string }
    expect(doc.status).toBe('deleted')
    const pub = await payload.find({ collection: 'news', where: { id: { equals: ids.newsExpired } }, overrideAccess: false, depth: 0 })
    expect(pub.totalDocs).toBe(0)
  })

  it('a second run changes nothing new', async () => {
    const again = await runContentExpiry(payload, now)
    const mine = (r: Record<string, number>) => Object.values(r).reduce((a, b) => a + b, 0)
    expect(again.failed).toBe(0)
    expect(mine(again.trashed)).toBe(0)
    expect(await state('news', ids.newTrash)).toBe('trashed')
  })
})
