import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { News, User } from '@/payload-types'
import config from '@/payload.config'

/**
 * News collection and its private supporting collections (News stage 2). Access checks go
 * through `overrideAccess: false`, as a REST/GraphQL request would. LOCAL database only.
 */
let payload: Payload
let admin: User
let resident: User
let residentId = 0
const run = `n${Date.now().toString(36)}`
const newsIds: number[] = []
let counter = 0
const userIds: number[] = []
const sourceIds: number[] = []

const asUser = (user: User | null) => ({ overrideAccess: false, user })
/** Required source fields that have defaults in the admin. */
const sourceDefaults = { trustLevel: 'standard', contentUsage: 'unknown' } as const

async function makeNews(data: Partial<News>, locale: 'en' | 'kn' = 'en') {
  const doc = await payload.create({
    collection: 'news',
    locale,
    data: {
      title: `Story ${++counter} ${run}`,
      category: 'village',
      coverageLocation: 'nirna',
      newsOrigin: 'admin',
      ...data,
    } as News,
    ...asUser(admin),
  })
  newsIds.push(doc.id)
  return doc
}

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  admin = await payload.create({
    collection: 'users',
    data: {
      email: `news-admin-${run}@test.local`,
      password: `pw-${run}-A!a`,
      name: 'News Admin',
      role: 'super-admin',
      accountStatus: 'active',
    },
  })
  const r = await payload.create({
    collection: 'residents',
    data: {
      email: `news-resident-${run}@test.local`,
      password: `pw-${run}-R!a`,
      name: 'News Resident',
      accountStatus: 'active',
      _verified: true,
    } as never,
  })
  residentId = r.id
  resident = { ...r, collection: 'residents' } as unknown as User
  userIds.push(admin.id)
})

afterAll(async () => {
  for (const id of newsIds) await payload.delete({ collection: 'news', id, trash: true }).catch(() => undefined)
  for (const id of sourceIds) await payload.delete({ collection: 'news-sources', id }).catch(() => undefined)
  await payload.delete({ collection: 'news-sync-logs', where: { summary: { like: run } } }).catch(() => undefined)
  if (residentId) await payload.delete({ collection: 'residents', id: residentId }).catch(() => undefined)
  for (const id of userIds) {
    await payload.update({ collection: 'users', id, data: { accountStatus: 'deactivated' } }).catch(() => undefined)
    await payload.delete({ collection: 'users', id }).catch(() => undefined)
  }
})

describe('News: one collection, status-based visibility', () => {
  it('saves a status change from the other language tab (no title needed there)', async () => {
    const doc = await makeNews({})
    const updated = await payload.update({
      collection: 'news',
      id: doc.id,
      locale: 'kn',
      data: { status: 'unpublished' },
      ...asUser(admin),
    })
    expect(updated.status).toBe('unpublished')
  })

  it('requires a headline when an article is created', async () => {
    await expect(makeNews({ title: '' })).rejects.toThrow()
  })

  it('starts as a draft; publishing stamps the date and the author', async () => {
    const draft = await makeNews({})
    expect(draft.status).toBe('draft')
    expect(draft.publishedAt ?? null).toBeNull()
    const published = await payload.update({
      collection: 'news',
      id: draft.id,
      data: { status: 'published' },
      ...asUser(admin),
    })
    expect(published.publishedAt).toBeTruthy()
    const author = typeof published.author === 'object' ? published.author?.id : published.author
    expect(author).toBe(admin.id)
  })

  it('shows the public only published articles', async () => {
    const statuses = ['draft', 'published', 'unpublished', 'pending-review', 'archived'] as const
    const docs = await Promise.all(statuses.map((status) => makeNews({ status })))
    const visible = await payload.find({
      collection: 'news',
      where: { id: { in: docs.map((d) => d.id) } },
      ...asUser(null),
    })
    expect(visible.docs.map((d) => d.status)).toEqual(['published'])
    const asResident = await payload.find({
      collection: 'news',
      where: { id: { in: docs.map((d) => d.id) } },
      ...asUser(resident),
    })
    expect(asResident.docs).toHaveLength(1)
  })

  it('keeps an external article without a NIRNA author', async () => {
    const external = await makeNews({
      newsOrigin: 'external_api',
      sourceType: 'external-news',
      sourceName: 'Example Publisher',
      originalArticleUrl: `https://example.com/${run}`,
      sourcePermissionStatus: 'summary',
      status: 'pending-review',
    })
    expect(external.author ?? null).toBeNull()
    expect(external.sourceName).toBe('Example Publisher')
  })

  it('gives a Kannada-only article an automatic address', async () => {
    const kn = await makeNews({ title: `ನಿರ್ಣಾ ಸುದ್ದಿ ${run}` }, 'kn')
    expect(kn.slug).toMatch(/^news-\d{8}-[a-z0-9]{4}$/)
  })

  it('refuses a second article with the same import fingerprint', async () => {
    await makeNews({ dedupeKey: `dk-${run}`, newsOrigin: 'external_api', status: 'pending-review' })
    await expect(
      makeNews({ dedupeKey: `dk-${run}`, newsOrigin: 'external_api', status: 'pending-review' }),
    ).rejects.toThrow()
  })
})

describe('News: Trash (soft delete), restore and permanent delete', () => {
  it('trashing hides the article everywhere public, keeps it for the Super Admin, and records who', async () => {
    const doc = await makeNews({ status: 'published' })
    const trashed = await payload.update({
      collection: 'news',
      id: doc.id,
      data: { deletedAt: new Date().toISOString() },
      ...asUser(admin),
    })
    expect(trashed.status).toBe('deleted')
    const deletedBy = typeof trashed.deletedBy === 'object' ? trashed.deletedBy?.id : trashed.deletedBy
    expect(deletedBy).toBe(admin.id)

    const publicFind = await payload.find({ collection: 'news', where: { id: { equals: doc.id } }, ...asUser(null) })
    expect(publicFind.docs).toHaveLength(0)
    const adminDefault = await payload.find({ collection: 'news', where: { id: { equals: doc.id } }, ...asUser(admin) })
    expect(adminDefault.docs).toHaveLength(0)
    const adminTrash = await payload.find({
      collection: 'news',
      trash: true,
      where: { and: [{ id: { equals: doc.id } }, { deletedAt: { exists: true } }] },
      ...asUser(admin),
    })
    expect(adminTrash.docs).toHaveLength(1)
  })

  it('restoring brings it back unpublished, never straight back online', async () => {
    const doc = await makeNews({ status: 'published' })
    await payload.update({ collection: 'news', id: doc.id, data: { deletedAt: new Date().toISOString() }, ...asUser(admin) })
    const restored = await payload.update({
      collection: 'news',
      id: doc.id,
      trash: true,
      data: { deletedAt: null },
      ...asUser(admin),
    })
    expect(restored.deletedAt ?? null).toBeNull()
    expect(restored.status).toBe('unpublished')
  })

  it('choosing status "Deleted" also moves it to the Trash', async () => {
    const doc = await makeNews({ status: 'published' })
    const updated = await payload.update({ collection: 'news', id: doc.id, data: { status: 'deleted' }, ...asUser(admin) })
    expect(updated.deletedAt).toBeTruthy()
  })

  it('the Super Admin can delete permanently', async () => {
    const doc = await makeNews({})
    await payload.update({ collection: 'news', id: doc.id, data: { deletedAt: new Date().toISOString() }, ...asUser(admin) })
    await payload.delete({ collection: 'news', id: doc.id, trash: true, ...asUser(admin) })
    const gone = await payload.find({ collection: 'news', trash: true, where: { id: { equals: doc.id } } })
    expect(gone.docs).toHaveLength(0)
  })

  it('the public and residents cannot write news', async () => {
    for (const user of [null, resident]) {
      await expect(
        payload.create({ collection: 'news', locale: 'en', data: { title: 'x' } as News, ...asUser(user) }),
      ).rejects.toThrow()
    }
  })
})

describe('Supporting collections are private', () => {
  it('only the Super Admin can read or manage News Sources', async () => {
    const source = await payload.create({
      collection: 'news-sources',
      data: { name: `Test source ${run}`, provider: 'rss', feedUrl: 'https://example.com/feed.xml', ...sourceDefaults },
      ...asUser(admin),
    })
    sourceIds.push(source.id)
    expect(source.enabled).toBe(false)
    expect(source.contentUsage).toBe('unknown')
    for (const user of [null, resident]) {
      await expect(payload.find({ collection: 'news-sources', ...asUser(user) })).rejects.toThrow()
      await expect(
        payload.create({ collection: 'news-sources', data: { name: 'x', provider: 'gnews', ...sourceDefaults }, ...asUser(user) }),
      ).rejects.toThrow()
    }
  })

  it('an RSS source needs an https feed address', async () => {
    await expect(
      payload.create({ collection: 'news-sources', data: { name: 'Bad', provider: 'rss', feedUrl: 'ftp://x', ...sourceDefaults }, ...asUser(admin) }),
    ).rejects.toThrow()
  })

  it('nobody can write Sync History or the Audit log through the API, not even the Super Admin', async () => {
    await expect(
      payload.create({ collection: 'news-sync-logs', data: { startedAt: new Date().toISOString(), status: 'running', summary: run }, ...asUser(admin) }),
    ).rejects.toThrow()
    await expect(
      payload.create({ collection: 'audit-log', data: { action: 'article.created', actorType: 'system' }, ...asUser(admin) }),
    ).rejects.toThrow()
    for (const user of [null, resident]) {
      await expect(payload.find({ collection: 'news-sync-logs', ...asUser(user) })).rejects.toThrow()
      await expect(payload.find({ collection: 'audit-log', ...asUser(user) })).rejects.toThrow()
    }
    // The Super Admin can read them.
    await expect(payload.find({ collection: 'audit-log', ...asUser(admin) })).resolves.toBeTruthy()
  })
})
