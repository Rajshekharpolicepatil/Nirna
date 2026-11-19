import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { runSource } from '@/lib/newsSync/runSource'
import type { News, User } from '@/payload-types'
import config from '@/payload.config'

/**
 * Audit history (News stage 9): every important action is recorded with who did it, and the
 * log cannot be changed by anyone through the API. LOCAL database only.
 */
let payload: Payload
let admin: User
let reporter: User
const run = `a${Date.now().toString(36)}`
const newsIds: number[] = []
const sourceIds: number[] = []
const as = (user: User | null) => ({ overrideAccess: false, user })

const entriesFor = async (articleId: number) =>
  (await payload.find({ collection: 'audit-log', where: { and: [{ targetCollection: { equals: 'news' } }, { recordId: { equals: articleId } }] }, sort: 'createdAt', limit: 50, depth: 0 })).docs

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  admin = await payload.create({
    collection: 'users',
    data: { email: `audit-admin-${run}@test.local`, password: `pw-${run}-A!a`, name: 'Audit Admin', role: 'super-admin', accountStatus: 'active' },
  })
  reporter = await payload.create({
    collection: 'users',
    data: { email: `audit-rep-${run}@test.local`, password: `pw-${run}-R!a`, name: 'Audit Reporter', role: 'reporter', accountStatus: 'active', coverageLocation: 'nirna' },
  })
})

afterAll(async () => {
  for (const id of newsIds) await payload.delete({ collection: 'news', id, trash: true }).catch(() => undefined)
  for (const id of sourceIds) {
    await payload.delete({ collection: 'news-sync-logs', where: { source: { equals: id } } }).catch(() => undefined)
    await payload.delete({ collection: 'news-sources', id }).catch(() => undefined)
  }
  for (const u of [reporter, admin]) {
    await payload.update({ collection: 'users', id: u.id, data: { accountStatus: 'deactivated' } }).catch(() => undefined)
    await payload.delete({ collection: 'users', id: u.id }).catch(() => undefined)
  }
})

describe('Audit history', () => {
  it("records a reporter's article lifecycle with the reporter as actor", async () => {
    const doc = await payload.create({
      collection: 'news',
      locale: 'en',
      data: { title: `Audit story ${run}`, category: 'village', coverageLocation: 'nirna', newsOrigin: 'reporter' } as News,
      ...as(reporter),
    })
    newsIds.push(doc.id)
    await payload.update({ collection: 'news', id: doc.id, locale: 'en', data: { title: `Audit story edited ${run}` }, ...as(reporter) })
    await payload.update({ collection: 'news', id: doc.id, data: { status: 'published' }, ...as(reporter) })
    await payload.update({ collection: 'news', id: doc.id, data: { status: 'unpublished' }, ...as(reporter) })
    await payload.update({ collection: 'news', id: doc.id, data: { deletedAt: new Date().toISOString() }, ...as(reporter) })
    await payload.update({ collection: 'news', id: doc.id, trash: true, data: { deletedAt: null }, ...as(admin) })

    const log = await entriesFor(doc.id)
    expect(log.map((e) => e.action)).toEqual([
      'article.created',
      'article.edited',
      'article.published',
      'article.unpublished',
      'article.deleted',
      'article.restored',
    ])
    expect(log.slice(0, 5).every((e) => e.actor === reporter.id && e.actorType === 'user')).toBe(true)
    expect(log[5]!.actor).toBe(admin.id)
    expect(log[0]!.actorLabel).toBe('Audit Reporter')
  })

  it('records a permanent delete, keeping the title after the article is gone', async () => {
    const doc = await payload.create({
      collection: 'news',
      locale: 'en',
      data: { title: `Purge me ${run}`, category: 'village', coverageLocation: 'nirna', newsOrigin: 'admin' } as News,
      ...as(admin),
    })
    await payload.update({ collection: 'news', id: doc.id, data: { deletedAt: new Date().toISOString() }, ...as(admin) })
    await payload.delete({ collection: 'news', id: doc.id, trash: true, ...as(admin) })
    const log = await entriesFor(doc.id)
    expect(log.at(-1)).toMatchObject({ action: 'article.purged', recordTitle: `Purge me ${run}`, actor: admin.id })
  })

  it('records external approve / reject by the Super Admin', async () => {
    const mk = async (title: string) => {
      const d = await payload.create({
        collection: 'news',
        locale: 'en',
        data: { title, status: 'pending-review', category: 'village', coverageLocation: 'bidar', newsOrigin: 'external_api', sourceName: 'Example' } as News,
        ...as(admin),
      })
      newsIds.push(d.id)
      return d
    }
    const a = await mk(`Approve me ${run}`)
    const r = await mk(`Reject me ${run}`)
    await payload.update({ collection: 'news', id: a.id, data: { status: 'published' }, ...as(admin) })
    await payload.update({ collection: 'news', id: r.id, data: { status: 'archived' }, ...as(admin) })
    expect((await entriesFor(a.id)).at(-1)?.action).toBe('external.approved')
    expect((await entriesFor(r.id)).at(-1)?.action).toBe('external.rejected')
  })

  it('records sources being enabled and disabled', async () => {
    const s = await payload.create({
      collection: 'news-sources',
      data: { name: `Audit source ${run}`, provider: 'rss', feedUrl: 'https://feeds.example.com/a.xml', trustLevel: 'standard', contentUsage: 'unknown' },
      ...as(admin),
    })
    sourceIds.push(s.id)
    await payload.update({ collection: 'news-sources', id: s.id, data: { enabled: true }, ...as(admin) })
    await payload.update({ collection: 'news-sources', id: s.id, data: { enabled: false }, ...as(admin) })
    const log = await payload.find({ collection: 'audit-log', where: { source: { equals: s.id } }, sort: 'createdAt', depth: 0 })
    expect(log.docs.map((e) => e.action)).toEqual(['source.enabled', 'source.disabled'])
  })

  it('the sync records imports once, as the system (no duplicate generic entries)', async () => {
    const s = await payload.create({
      collection: 'news-sources',
      data: { name: `Audit feed ${run}`, provider: 'rss', feedUrl: 'https://feeds.example.com/b.xml', enabled: true, trustLevel: 'official', contentUsage: 'headline-link', coverageLocations: ['bidar'], sourceLanguage: 'en' },
    })
    sourceIds.push(s.id)
    const xml = `<rss version="2.0"><channel><item><title>Bidar audit item ${run}</title><link>https://feeds.example.com/${run}</link><pubDate>Thu, 13 Nov 2026 09:00:00 GMT</pubDate></item></channel></rss>`
    await runSource(payload, s, { fetchImpl: async () => ({ ok: true, status: 200, headers: { get: () => null }, text: async () => xml }), now: new Date('2026-11-14T00:30:00Z'), retryDelayMs: 0 })
    const imported = await payload.find({ collection: 'news', trash: true, where: { externalSource: { equals: s.id } }, depth: 0 })
    newsIds.push(...imported.docs.map((d) => d.id))
    const log = await entriesFor(imported.docs[0]!.id)
    expect(log.map((e) => e.action)).toEqual(['external.imported'])
    expect(log[0]!.actorType).toBe('system')
  })

  it('nobody can change or delete audit entries through the API — not even the Super Admin', async () => {
    const entry = (await payload.find({ collection: 'audit-log', limit: 1, depth: 0 })).docs[0]!
    for (const user of [admin, reporter, null]) {
      await expect(payload.update({ collection: 'audit-log', id: entry.id, data: { result: 'tampered' }, ...as(user) })).rejects.toThrow()
      await expect(payload.delete({ collection: 'audit-log', id: entry.id, ...as(user) })).rejects.toThrow()
    }
    await expect(payload.find({ collection: 'audit-log', ...as(reporter) })).rejects.toThrow()
  })
})
