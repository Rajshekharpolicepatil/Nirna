import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { runSource } from '@/lib/newsSync/runSource'
import type { FetchLike } from '@/lib/newsSync/types'
import type { NewsSource } from '@/payload-types'
import config from '@/payload.config'

/**
 * External news collection end to end, with a FAKE network (recorded-style sample responses;
 * all sample content is invented test data). Writes to the LOCAL database only.
 */
let payload: Payload
const run = `x${Date.now().toString(36)}`
const NOW = new Date('2026-11-14T00:30:00Z')
const sourceIds: number[] = []

const ok = (body: string) => ({ ok: true, status: 200, headers: { get: () => null }, text: async () => body })
const fail = (status: number) => ({ ok: false, status, headers: { get: () => null }, text: async () => '' })

const rss = (items: { title: string; link: string; guid?: string; date?: string; desc?: string }[]) =>
  `<?xml version="1.0"?><rss version="2.0"><channel><title>t</title>${items
    .map(
      (i) =>
        `<item><title>${i.title}</title><link>${i.link}</link>${i.guid ? `<guid>${i.guid}</guid>` : ''}${
          i.date ? `<pubDate>${i.date}</pubDate>` : ''
        }${i.desc ? `<description>${i.desc}</description>` : ''}</item>`,
    )
    .join('')}</channel></rss>`

async function makeSource(data: Partial<NewsSource>) {
  const s = await payload.create({
    collection: 'news-sources',
    data: {
      name: `Feed ${sourceIds.length} ${run}`,
      provider: 'rss',
      feedUrl: `https://feeds.example.com/${run}/${sourceIds.length}.xml`,
      enabled: true,
      autoPublish: true,
      trustLevel: 'official',
      contentUsage: 'summary',
      coverageLocations: ['bidar'],
      sourceLanguage: 'en',
      ...data,
    } as NewsSource,
  })
  sourceIds.push(s.id)
  return s
}

const newsFrom = (sourceId: number) =>
  payload.find({ collection: 'news', trash: true, where: { externalSource: { equals: sourceId } }, locale: 'en', limit: 50, depth: 0 })

beforeAll(async () => {
  payload = await getPayload({ config: await config })
})

afterAll(async () => {
  for (const id of sourceIds) {
    const docs = await newsFrom(id)
    for (const d of docs.docs) await payload.delete({ collection: 'news', id: d.id, trash: true }).catch(() => undefined)
    await payload.delete({ collection: 'news-sync-logs', where: { source: { equals: id } } }).catch(() => undefined)
    await payload.delete({ collection: 'news-sources', id }).catch(() => undefined)
  }
})

describe('RSS sync', () => {
  it('imports, publishes eligible items, holds uncertain ones, excludes others, and logs it all', async () => {
    const source = await makeSource({})
    const feed = rss([
      { title: `Bidar district road works begin ${run}`, link: `https://news.example.gov.in/${run}/1`, guid: `${run}-1`, date: 'Thu, 13 Nov 2026 09:00:00 GMT', desc: 'Short official summary.' },
      { title: `Village market prices ${run}`, link: `https://news.example.gov.in/${run}/2`, guid: `${run}-2`, date: 'Thu, 13 Nov 2026 09:00:00 GMT' },
      { title: `Story from another state entirely ${run}`, link: `https://news.example.gov.in/${run}/3`, date: 'Thu, 13 Nov 2026 09:00:00 GMT' },
    ])
    const fetchImpl: FetchLike = async () => ok(feed)

    const s = await runSource(payload, source, { fetchImpl, now: NOW, retryDelayMs: 0 })
    // Item 1 names Bidar → published. Items 2 and 3 name no place: this Bidar-only feed makes them
    // "possibly Bidar", which is uncertain → Pending Review (never published on a guess).
    expect(s).toMatchObject({ status: 'success', fetched: 3, imported: 3, published: 1, heldForReview: 2, excluded: 0, duplicates: 0 })

    const docs = (await newsFrom(source.id)).docs
    const published = docs.find((d) => d.title?.startsWith('Bidar district'))!
    expect(published.status).toBe('published')
    expect(published.coverageLocation).toBe('bidar')
    expect(published.newsOrigin).toBe('official_rss')
    expect(published.sourceType).toBe('government-rss')
    expect(published.author ?? null).toBeNull()
    expect(published.summary).toBe('Short official summary.')
    expect(published.originalArticleUrl).toBe(`https://news.example.gov.in/${run}/1`)
    expect(published.dedupeKey).toBeTruthy()

    const held = docs.find((d) => d.title?.startsWith('Village market'))!
    expect(held.status).toBe('pending-review')
    expect(held.reviewNote).toMatch(/not named/)

    const log = await payload.findByID({ collection: 'news-sync-logs', id: s.logId! })
    expect(log.status).toBe('success')
    expect(log.imported).toBe(3)
    expect(log.finishedAt).toBeTruthy()

    const src = await payload.findByID({ collection: 'news-sources', id: source.id })
    expect(src.lastSuccessAt).toBeTruthy()
    expect(src.lastError ?? null).toBeNull()

    const audit = await payload.find({
      collection: 'audit-log',
      where: { and: [{ source: { equals: source.id } }, { action: { equals: 'external.imported' } }] },
    })
    expect(audit.docs.map((a) => a.action)).toEqual(['external.imported', 'external.imported', 'external.imported'])
  })

  it('a second run (or a retry) imports nothing twice', async () => {
    const source = await makeSource({})
    const feed = rss([
      { title: `Bidar water supply notice ${run}`, link: `https://news.example.gov.in/${run}/w?utm_source=rss`, date: 'Thu, 13 Nov 2026 09:00:00 GMT' },
    ])
    const fetchImpl: FetchLike = async () => ok(feed)
    await runSource(payload, source, { fetchImpl, now: NOW, retryDelayMs: 0 })
    const again = await runSource(payload, source, { fetchImpl, now: NOW, retryDelayMs: 0 })
    expect(again).toMatchObject({ imported: 0, duplicates: 1 })
    // Same article with a different tracking tag / http: still a duplicate.
    const variant = rss([
      { title: `Bidar water supply notice ${run}`, link: `http://www.news.example.gov.in/${run}/w`, date: 'Thu, 13 Nov 2026 09:00:00 GMT' },
    ])
    const third = await runSource(payload, source, { fetchImpl: async () => ok(variant), now: NOW, retryDelayMs: 0 })
    expect(third).toMatchObject({ imported: 0, duplicates: 1 })
    expect((await newsFrom(source.id)).docs).toHaveLength(1)
  })

  it('the same headline re-issued across midnight (new link) is still one article', async () => {
    const source = await makeSource({})
    const title = `Bidar health camp dates ${run}`
    const first = rss([{ title, link: `https://news.example.gov.in/${run}/hc-1`, date: 'Thu, 12 Nov 2026 23:50:00 GMT' }])
    const second = rss([{ title, link: `https://news.example.gov.in/${run}/hc-2`, date: 'Fri, 13 Nov 2026 00:10:00 GMT' }])
    await runSource(payload, source, { fetchImpl: async () => ok(first), now: NOW, retryDelayMs: 0 })
    const again = await runSource(payload, source, { fetchImpl: async () => ok(second), now: NOW, retryDelayMs: 0 })
    expect(again).toMatchObject({ imported: 0, duplicates: 1 })
  })

  it('does not re-import an article the Super Admin deleted', async () => {
    const source = await makeSource({})
    const feed = rss([{ title: `Bidar fair announced ${run}`, link: `https://news.example.gov.in/${run}/fair`, date: 'Thu, 13 Nov 2026 09:00:00 GMT' }])
    await runSource(payload, source, { fetchImpl: async () => ok(feed), now: NOW, retryDelayMs: 0 })
    const doc = (await newsFrom(source.id)).docs[0]!
    await payload.update({ collection: 'news', id: doc.id, data: { deletedAt: new Date().toISOString() } })
    const again = await runSource(payload, source, { fetchImpl: async () => ok(feed), now: NOW, retryDelayMs: 0 })
    expect(again.imported).toBe(0)
  })

  it('a source set to review everything never publishes', async () => {
    const source = await makeSource({ autoPublish: false })
    const feed = rss([{ title: `Bidar health camp held ${run}`, link: `https://news.example.gov.in/${run}/h`, date: 'Thu, 13 Nov 2026 09:00:00 GMT' }])
    const s = await runSource(payload, source, { fetchImpl: async () => ok(feed), now: NOW, retryDelayMs: 0 })
    expect(s).toMatchObject({ imported: 1, published: 0, heldForReview: 1 })
  })

  it('only shows a summary when the source permits it', async () => {
    const source = await makeSource({ contentUsage: 'headline-link' })
    const feed = rss([{ title: `Bidar school results ${run}`, link: `https://news.example.gov.in/${run}/s`, date: 'Thu, 13 Nov 2026 09:00:00 GMT', desc: 'Publisher text.' }])
    await runSource(payload, source, { fetchImpl: async () => ok(feed), now: NOW, retryDelayMs: 0 })
    const doc = (await newsFrom(source.id)).docs[0]!
    expect(doc.summary ?? null).toBeNull()
    expect(doc.category).toBe('education')
  })

  it('Hindi items are held for review (the site shows Kannada and English only)', async () => {
    const source = await makeSource({ coverageLocations: ['india'] })
    const feed = rss([{ title: `परीक्षण समाचार ${run}`, link: `https://news.example.gov.in/${run}/hi` }])
    const s = await runSource(payload, source, { fetchImpl: async () => ok(feed), now: NOW, retryDelayMs: 0 })
    expect(s.heldForReview).toBe(1)
    const doc = (await newsFrom(source.id)).docs[0]!
    expect(doc.originalLanguage).toBe('hi')
    expect(doc.reviewNote).toMatch(/translation/)
  })

  it('records an unavailable feed as a failed run with the error, after one retry', async () => {
    const source = await makeSource({})
    let calls = 0
    const s = await runSource(payload, source, {
      fetchImpl: async () => {
        calls++
        return fail(503)
      },
      now: NOW,
      retryDelayMs: 0,
    })
    expect(calls).toBe(2)
    expect(s.status).toBe('failed')
    const log = await payload.findByID({ collection: 'news-sync-logs', id: s.logId! })
    expect(log.status).toBe('failed')
    expect(log.errors).toMatch(/HTTP 503/)
    const src = await payload.findByID({ collection: 'news-sources', id: source.id })
    expect(src.lastError).toMatch(/503/)
  })
})

describe('GNews sync', () => {
  it('imports via the API without ever storing the key', async () => {
    const source = await makeSource({
      provider: 'gnews',
      feedUrl: undefined,
      trustLevel: 'standard',
      contentUsage: 'headline-link',
      coverageLocations: ['nirna', 'bidar', 'karnataka'],
      queries: [{ query: 'Bidar', coverageLocation: 'bidar' }],
    })
    const body = JSON.stringify({
      totalArticles: 1,
      articles: [
        {
          id: `g-${run}`,
          title: `Test: Bidar college fest ${run}`,
          description: 'Test description',
          url: `https://daily.example.com/${run}/g`,
          publishedAt: '2026-11-13T04:00:00Z',
          lang: 'en',
          source: { id: 'd', name: 'Example Daily', url: 'https://daily.example.com', country: 'in' },
        },
      ],
    })
    const s = await runSource(payload, source, { fetchImpl: async () => ok(body), now: NOW, retryDelayMs: 0, gnewsApiKey: 'SECRET-KEY-XYZ' })
    expect(s).toMatchObject({ imported: 1, published: 1 })
    const doc = (await newsFrom(source.id)).docs[0]!
    expect(doc).toMatchObject({ newsOrigin: 'external_api', sourceName: 'Example Daily', externalArticleId: `g-${run}`, sourcePermissionStatus: 'headline-link' })
    const log = await payload.findByID({ collection: 'news-sync-logs', id: s.logId! })
    expect(JSON.stringify(log)).not.toContain('SECRET-KEY-XYZ')
    expect(log.apiUsage).toMatch(/1 request/)
  })
})
