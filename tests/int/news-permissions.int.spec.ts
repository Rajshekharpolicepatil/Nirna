import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { News, User } from '@/payload-types'
import config from '@/payload.config'

/**
 * Reporter / Super Admin / public permissions on News and Media (News stage 3). Every call uses
 * `overrideAccess: false` with a real user — the same checks a REST or GraphQL request gets.
 * LOCAL database only.
 */
let payload: Payload
let admin: User
let reporterA: User
let reporterB: User
let inactiveReporter: User
const run = `p${Date.now().toString(36)}`
let n = 0
const newsIds: number[] = []
const mediaIds: number[] = []
const userIds: number[] = []

const as = (user: User | null) => ({ overrideAccess: false, user })
const idOf = (rel: unknown) => (rel && typeof rel === 'object' ? (rel as { id: number }).id : rel)
const base = { category: 'village', coverageLocation: 'nirna', newsOrigin: 'admin' } as const

async function user(role: User['role'], extra: Partial<User> = {}) {
  const u = await payload.create({
    collection: 'users',
    data: {
      email: `${role}-${++n}-${run}@test.local`,
      password: `pw-${run}-${n}!A`,
      name: `${role} ${n}`,
      role,
      accountStatus: 'active',
      ...(role === 'reporter' ? { coverageLocation: 'nirna' as const } : {}),
      ...extra,
    },
  })
  userIds.push(u.id)
  return u
}

async function article(by: User, data: Partial<News> = {}) {
  const doc = await payload.create({
    collection: 'news',
    locale: 'en',
    data: { title: `Article ${++n} ${run}`, ...base, ...data } as News,
    ...as(by),
  })
  newsIds.push(doc.id)
  return doc
}

const trash = (id: number, by: User) =>
  payload.update({ collection: 'news', id, data: { deletedAt: new Date().toISOString() }, ...as(by) })

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  admin = await user('super-admin')
  reporterA = await user('reporter')
  reporterB = await user('reporter')
  inactiveReporter = await user('reporter', { accountStatus: 'deactivated' })
})

afterAll(async () => {
  for (const id of newsIds) await payload.delete({ collection: 'news', id, trash: true }).catch(() => undefined)
  for (const id of mediaIds) await payload.delete({ collection: 'media', id }).catch(() => undefined)
  for (const id of userIds) {
    await payload.update({ collection: 'users', id, data: { accountStatus: 'deactivated' } }).catch(() => undefined)
    await payload.delete({ collection: 'users', id }).catch(() => undefined)
  }
})

describe('Reporter: own articles', () => {
  it('creates an article; the server sets author and origin, whatever the browser sends', async () => {
    const doc = await article(reporterA, {
      author: admin.id,
      newsOrigin: 'external_api',
      dedupeKey: `forged-${run}`,
      publishedAt: '2000-01-01T00:00:00.000Z',
    })
    expect(idOf(doc.author)).toBe(reporterA.id)
    expect(doc.newsOrigin).toBe('reporter')
    expect(doc.sourceType).toBe('nirna-reporter')
    expect(doc.dedupeKey ?? null).toBeNull()
    expect(doc.publishedAt ?? null).toBeNull()
    expect(doc.status).toBe('draft')
  })

  it('publishes directly, without approval, and the date is stamped by the server', async () => {
    const doc = await article(reporterA, { status: 'published' })
    expect(doc.status).toBe('published')
    expect(doc.publishedAt).toBeTruthy()
  })

  it('edits their own draft and their own published article', async () => {
    const draft = await article(reporterA)
    const published = await article(reporterA, { status: 'published' })
    for (const doc of [draft, published]) {
      const updated = await payload.update({
        collection: 'news',
        id: doc.id,
        locale: 'en',
        data: { title: `Edited ${doc.id}` },
        ...as(reporterA),
      })
      expect(updated.title).toBe(`Edited ${doc.id}`)
    }
  })

  it('unpublishes their own article', async () => {
    const doc = await article(reporterA, { status: 'published' })
    const updated = await payload.update({ collection: 'news', id: doc.id, data: { status: 'unpublished' }, ...as(reporterA) })
    expect(updated.status).toBe('unpublished')
  })

  it('cannot use review/archive statuses or take over the article', async () => {
    const doc = await article(reporterA)
    for (const status of ['pending-review', 'archived'] as const) {
      await expect(payload.update({ collection: 'news', id: doc.id, data: { status }, ...as(reporterA) })).rejects.toThrow()
    }
    const updated = await payload.update({
      collection: 'news',
      id: doc.id,
      data: { author: reporterB.id, newsOrigin: 'external_api' },
      ...as(reporterA),
    })
    expect(idOf(updated.author)).toBe(reporterA.id)
    expect(updated.newsOrigin).toBe('reporter')
  })

  it('deletes their own draft and published articles (to the Trash), which vanish from the public', async () => {
    for (const status of ['draft', 'published'] as const) {
      const doc = await article(reporterA, { status })
      const trashed = await trash(doc.id, reporterA)
      expect(trashed.status).toBe('deleted')
      expect(idOf(trashed.deletedBy)).toBe(reporterA.id)
      const publicView = await payload.find({ collection: 'news', where: { id: { equals: doc.id } }, ...as(null) })
      expect(publicView.docs).toHaveLength(0)
      // Still in their own history (Deleted items), read-only.
      const own = await payload.find({
        collection: 'news',
        trash: true,
        where: { and: [{ id: { equals: doc.id } }, { deletedAt: { exists: true } }] },
        ...as(reporterA),
      })
      expect(own.docs).toHaveLength(1)
    }
  })

  it('sees all news in the admin, including other reporters’ drafts (requirements §5.1)', async () => {
    const mine = await article(reporterA)
    const theirsDraft = await article(reporterB)
    const theirsPublished = await article(reporterB, { status: 'published' })
    const ids = [mine.id, theirsDraft.id, theirsPublished.id]
    const seen = await payload.find({ collection: 'news', where: { id: { in: ids } }, ...as(reporterA) })
    expect(seen.docs.map((d) => d.id).sort()).toEqual(ids.sort())
    // The public still sees only the published one.
    const pub = await payload.find({ collection: 'news', where: { id: { in: ids } }, overrideAccess: false })
    expect(pub.docs.map((d) => d.id)).toEqual([theirsPublished.id])
  })
})

describe('Reporter: limits', () => {
  it("cannot edit or delete another reporter's article", async () => {
    const theirs = await article(reporterB, { status: 'published' })
    await expect(
      payload.update({ collection: 'news', id: theirs.id, locale: 'en', data: { title: 'Hijack' }, ...as(reporterA) }),
    ).rejects.toThrow()
    await expect(trash(theirs.id, reporterA)).rejects.toThrow()
    await expect(payload.delete({ collection: 'news', id: theirs.id, ...as(reporterA) })).rejects.toThrow()
  })

  it('cannot restore a deleted article or delete permanently', async () => {
    const doc = await article(reporterA)
    await trash(doc.id, reporterA)
    await expect(
      payload.update({ collection: 'news', id: doc.id, trash: true, data: { deletedAt: null }, ...as(reporterA) }),
    ).rejects.toThrow()
    await expect(payload.delete({ collection: 'news', id: doc.id, trash: true, ...as(reporterA) })).rejects.toThrow()
    const live = await article(reporterA)
    await expect(payload.delete({ collection: 'news', id: live.id, ...as(reporterA) })).rejects.toThrow()
  })

  it('cannot edit external articles, even ones without an author', async () => {
    const external = await article(admin, { newsOrigin: 'external_api', status: 'pending-review' })
    await expect(
      payload.update({ collection: 'news', id: external.id, data: { status: 'published' }, ...as(reporterA) }),
    ).rejects.toThrow()
    // They may read it (requirements §5.1: view external news), but never change it.
    const seen = await payload.find({ collection: 'news', where: { id: { equals: external.id } }, ...as(reporterA) })
    expect(seen.docs).toHaveLength(1)
    await expect(payload.delete({ collection: 'news', id: external.id, ...as(reporterA) })).rejects.toThrow()
  })

  it('cannot file an article as an external or government-feed source', async () => {
    await expect(article(reporterA, { sourceType: 'external-news' })).rejects.toThrow()
  })

  it('cannot feature their own article or make it a site announcement', async () => {
    const doc = await article(reporterA, { status: 'published', featured: true, showAsAnnouncement: true })
    expect(doc.featured).toBe(false)
    expect(doc.showAsAnnouncement).toBe(false)
    const edited = await payload.update({ collection: 'news', id: doc.id, data: { featured: true, showAsAnnouncement: true }, ...as(reporterA) })
    expect(edited.featured).toBe(false)
    expect(edited.showAsAnnouncement).toBe(false)
  })

  it('files news only for their own coverage area (and the places inside it)', async () => {
    // reporterA covers Nirna only.
    await expect(article(reporterA, { coverageLocation: 'india' })).rejects.toThrow(/coverage/)
    const own = await article(reporterA)
    await expect(
      payload.update({ collection: 'news', id: own.id, data: { coverageLocation: 'bidar' }, ...as(reporterA) }),
    ).rejects.toThrow(/coverage/)
    // A Bidar reporter may file Bidar and Nirna news, not Karnataka.
    const bidarReporter = await user('reporter', { coverageLocation: 'bidar' })
    expect((await article(bidarReporter, { coverageLocation: 'bidar' })).coverageLocation).toBe('bidar')
    expect((await article(bidarReporter, { coverageLocation: 'nirna' })).coverageLocation).toBe('nirna')
    await expect(article(bidarReporter, { coverageLocation: 'karnataka' })).rejects.toThrow(/coverage/)
    // "All locations" may file anywhere; the Super Admin is not limited.
    const anywhere = await user('reporter', { coverageLocation: 'all' })
    expect((await article(anywhere, { coverageLocation: 'india' })).coverageLocation).toBe('india')
    expect((await article(admin, { coverageLocation: 'india' })).coverageLocation).toBe('india')
  })

  it('an inactive reporter can do nothing', async () => {
    await expect(article(inactiveReporter)).rejects.toThrow()
    const mine = await article(reporterA, { status: 'published' })
    await expect(
      payload.update({ collection: 'news', id: mine.id, data: { status: 'unpublished' }, ...as(inactiveReporter) }),
    ).rejects.toThrow()
  })

  it('cannot read or manage sources, sync history or the audit log', async () => {
    await expect(payload.find({ collection: 'news-sources', ...as(reporterA) })).rejects.toThrow()
    await expect(payload.find({ collection: 'news-sync-logs', ...as(reporterA) })).rejects.toThrow()
    await expect(payload.find({ collection: 'audit-log', ...as(reporterA) })).rejects.toThrow()
    await expect(
      payload.create({
        collection: 'news-sources',
        data: { name: 'x', provider: 'gnews', trustLevel: 'standard', contentUsage: 'unknown' },
        ...as(reporterA),
      }),
    ).rejects.toThrow()
  })
})

describe('Super Admin', () => {
  it("edits any article, restores a reporter's deleted article (as unpublished) and deletes permanently", async () => {
    const doc = await article(reporterA, { status: 'published' })
    const edited = await payload.update({ collection: 'news', id: doc.id, locale: 'en', data: { title: 'By admin' }, ...as(admin) })
    expect(edited.title).toBe('By admin')
    await trash(doc.id, reporterA)
    const restored = await payload.update({ collection: 'news', id: doc.id, trash: true, data: { deletedAt: null }, ...as(admin) })
    expect(restored.status).toBe('unpublished')
    expect(idOf(restored.author)).toBe(reporterA.id)
    await trash(doc.id, admin)
    await payload.delete({ collection: 'news', id: doc.id, trash: true, ...as(admin) })
    const gone = await payload.find({ collection: 'news', trash: true, where: { id: { equals: doc.id } } })
    expect(gone.docs).toHaveLength(0)
  })

  it('reviews and publishes an external article, which keeps no NIRNA author', async () => {
    const external = await article(admin, {
      newsOrigin: 'external_api',
      sourceName: 'Example Publisher',
      status: 'pending-review',
    })
    expect(external.author ?? null).toBeNull()
    const approved = await payload.update({ collection: 'news', id: external.id, data: { status: 'published' }, ...as(admin) })
    expect(approved.status).toBe('published')
    expect(approved.author ?? null).toBeNull()
  })
})

describe('Media Library', () => {
  // 1×1 transparent PNG.
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
    'base64',
  )
  const upload = (by: User | null, name: string) =>
    payload.create({
      collection: 'media',
      locale: 'en',
      data: { alt: `Test image ${run}` },
      file: { data: png, mimetype: 'image/png', name: `${name}-${run}.png`, size: png.length },
      ...as(by),
    })

  it('reporters upload images and manage only their own; the public cannot upload', async () => {
    const mine = await upload(reporterA, 'mine')
    mediaIds.push(mine.id)
    expect(idOf(mine.uploadedBy)).toBe(reporterA.id)
    const adminFile = await upload(admin, 'admins')
    mediaIds.push(adminFile.id)

    await expect(
      payload.update({ collection: 'media', id: mine.id, locale: 'en', data: { caption: 'ok' }, ...as(reporterA) }),
    ).resolves.toBeTruthy()
    await expect(
      payload.update({ collection: 'media', id: adminFile.id, locale: 'en', data: { caption: 'no' }, ...as(reporterA) }),
    ).rejects.toThrow()
    await expect(payload.delete({ collection: 'media', id: adminFile.id, ...as(reporterB) })).rejects.toThrow()
    await expect(upload(null, 'anon')).rejects.toThrow()
  })
})
