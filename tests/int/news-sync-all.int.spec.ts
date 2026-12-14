import { getPayload, type Payload } from 'payload'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { GET } from '@/app/api/news-sync/route'
import { RUN_LOCK, syncAllSources } from '@/lib/newsSync/syncAll'
import type { FetchLike } from '@/lib/newsSync/types'
import config from '@/payload.config'

/**
 * Whole-run behaviour (News stage 7): the overlap lock, crashed-run recovery, repeated schedule
 * deliveries, and the protected scheduled endpoint. Fake network; LOCAL database only.
 */
let payload: Payload
const run = `y${Date.now().toString(36)}`
const NOW = new Date('2026-11-14T00:30:00Z')
let sourceId = 0
const logIds: number[] = []

const feed = (n: number) =>
  `<rss version="2.0"><channel>${Array.from({ length: n }, (_, i) => `<item><title>Bidar notice ${i} ${run}</title><link>https://feeds.example.gov.in/${run}/${i}</link><pubDate>Thu, 13 Nov 2026 09:00:00 GMT</pubDate></item>`).join('')}</channel></rss>`
const fakeFetch: FetchLike = async () => ({ ok: true, status: 200, headers: { get: () => null }, text: async () => feed(2) })

const runLogs = () =>
  payload.find({ collection: 'news-sync-logs', where: { summary: { like: 'All sources' }, startedAt: { greater_than_equal: new Date(Date.now() - 600_000).toISOString() } }, limit: 100, depth: 0, sort: '-createdAt' })

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  // Only this test's source may be enabled (the seed's starter sources stay disabled).
  const others = await payload.find({ collection: 'news-sources', where: { enabled: { equals: true } }, limit: 100, depth: 0 })
  expect(others.docs).toHaveLength(0)
  const s = await payload.create({
    collection: 'news-sources',
    data: {
      name: `Run-all feed ${run}`,
      provider: 'rss',
      feedUrl: `https://feeds.example.gov.in/${run}.xml`,
      enabled: true,
      autoPublish: false,
      trustLevel: 'official',
      contentUsage: 'headline-link',
      coverageLocations: ['bidar'],
      sourceLanguage: 'en',
    },
  })
  sourceId = s.id
})

afterEach(async () => {
  // Never leave a lock behind between tests.
  await payload.update({ collection: 'news-sync-logs', where: { runLock: { equals: RUN_LOCK } }, data: { runLock: null } })
})

afterAll(async () => {
  const news = await payload.find({ collection: 'news', trash: true, where: { externalSource: { equals: sourceId } }, limit: 100, depth: 0 })
  for (const d of news.docs) await payload.delete({ collection: 'news', id: d.id, trash: true })
  await payload.delete({ collection: 'news-sync-logs', where: { source: { equals: sourceId } } })
  for (const id of logIds) await payload.delete({ collection: 'news-sync-logs', id }).catch(() => undefined)
  const recent = await runLogs()
  for (const l of recent.docs) await payload.delete({ collection: 'news-sync-logs', id: l.id }).catch(() => undefined)
  await payload.delete({ collection: 'news-sources', id: sourceId })
})

describe('Sync all sources', () => {
  it('runs every enabled source and records a whole-run entry, then releases the lock', async () => {
    const r = await syncAllSources(payload, { fetchImpl: fakeFetch, now: NOW, retryDelayMs: 0, trigger: 'manual' })
    expect(r.status).toBe('success')
    if (r.status === 'skipped') return
    expect(r.sources).toHaveLength(1)
    expect(r.totals).toMatchObject({ fetched: 2, imported: 2, heldForReview: 2, published: 0 })
    const log = await payload.findByID({ collection: 'news-sync-logs', id: r.logId })
    expect(log).toMatchObject({ status: 'success', imported: 2, trigger: 'manual' })
    expect(log.runLock ?? null).toBeNull()
    const audit = await payload.find({ collection: 'audit-log', where: { action: { in: ['sync.started', 'sync.completed'] } }, sort: '-createdAt', limit: 2 })
    expect(audit.docs.map((a) => a.action).sort()).toEqual(['sync.completed', 'sync.started'])
  })

  it('a second run while one is running is skipped (no overlap)', async () => {
    const holder = await payload.create({
      collection: 'news-sync-logs',
      data: { summary: `All sources — running (test holder ${run})`, status: 'running', startedAt: NOW.toISOString(), runLock: RUN_LOCK, lockExpiresAt: new Date(Date.now() + 600_000).toISOString() },
    })
    logIds.push(holder.id)
    const r = await syncAllSources(payload, { fetchImpl: fakeFetch, now: new Date(), retryDelayMs: 0 })
    expect(r).toMatchObject({ status: 'skipped', reason: 'Another sync is already running' })
  })

  it('two runs started at the same moment: only one does the work', async () => {
    let calls = 0
    const counting: FetchLike = async (...args) => {
      calls++
      return fakeFetch(...args)
    }
    const [a, b] = await Promise.all([
      syncAllSources(payload, { fetchImpl: counting, now: new Date(), retryDelayMs: 0 }),
      syncAllSources(payload, { fetchImpl: counting, now: new Date(), retryDelayMs: 0 }),
    ])
    expect([a.status, b.status].filter((s) => s === 'skipped')).toHaveLength(1)
    expect(calls).toBe(1)
  })

  it('a crashed run’s expired lock is released and the next run proceeds', async () => {
    const stale = await payload.create({
      collection: 'news-sync-logs',
      data: { summary: `All sources — running (stale ${run})`, status: 'running', startedAt: '2026-11-13T00:00:00Z', runLock: RUN_LOCK, lockExpiresAt: '2026-11-13T00:10:00Z' },
    })
    logIds.push(stale.id)
    const r = await syncAllSources(payload, { fetchImpl: fakeFetch, now: new Date(), retryDelayMs: 0 })
    expect(r.status).not.toBe('skipped')
    const released = await payload.findByID({ collection: 'news-sync-logs', id: stale.id })
    expect(released).toMatchObject({ status: 'failed' })
    expect(released.runLock ?? null).toBeNull()
  })

  it('the same scheduled run delivered twice is handled once', async () => {
    const executionId = `exec-${run}`
    const first = await syncAllSources(payload, { fetchImpl: fakeFetch, now: new Date(), retryDelayMs: 0, executionId, trigger: 'schedule' })
    expect(first.status).not.toBe('skipped')
    const second = await syncAllSources(payload, { fetchImpl: fakeFetch, now: new Date(), retryDelayMs: 0, executionId, trigger: 'schedule' })
    expect(second).toMatchObject({ status: 'skipped', reason: 'This scheduled run was already handled' })
  })

  it('a scheduled run with problems emails the office; "Sync now" does not (its result is on screen)', async () => {
    process.env.EMAIL_NOTIFY_TO = 'office@test.local'
    const sent: { subject: string; html: string }[] = []
    const spy = vi.spyOn(payload, 'sendEmail').mockImplementation(async (message) => {
      sent.push(message as never)
      return undefined as never
    })
    try {
      const broken: FetchLike = async () => {
        throw new Error('network down')
      }
      const scheduled = await syncAllSources(payload, {
        fetchImpl: broken,
        now: new Date(),
        retryDelayMs: 0,
        trigger: 'schedule',
        executionId: `office-${run}`,
      })
      expect(scheduled.status).toBe('failed')
      expect(sent).toHaveLength(1)
      expect(sent[0]!.subject).toMatch(/^News sync failed/)
      expect(sent[0]!.html).toContain(`Run-all feed ${run}: failed`)
      expect(sent[0]!.html).not.toContain('network down')
      await syncAllSources(payload, { fetchImpl: broken, now: new Date(), retryDelayMs: 0, trigger: 'manual' })
      expect(sent).toHaveLength(1)
    } finally {
      spy.mockRestore()
      delete process.env.EMAIL_NOTIFY_TO
    }
  })

  it('repeated runs never import the same article twice', async () => {
    await syncAllSources(payload, { fetchImpl: fakeFetch, now: new Date(), retryDelayMs: 0 })
    const news = await payload.find({ collection: 'news', trash: true, where: { externalSource: { equals: sourceId } }, limit: 100, depth: 0 })
    expect(news.totalDocs).toBe(2)
  })
})

describe('Scheduled endpoint /api/news-sync', () => {
  const call = (auth?: string) => GET(new Request('http://localhost/api/news-sync', { headers: auth ? { authorization: auth } : {} }))
  const saved = process.env.CRON_SECRET

  afterAll(() => {
    if (saved === undefined) delete process.env.CRON_SECRET
    else process.env.CRON_SECRET = saved
  })

  it('refuses everyone when CRON_SECRET is not configured', async () => {
    delete process.env.CRON_SECRET
    expect((await call('Bearer anything')).status).toBe(401)
  })

  it('refuses a missing or wrong secret, and never echoes the secret', async () => {
    process.env.CRON_SECRET = `test-secret-${run}-0123456789`
    for (const auth of [undefined, 'Bearer wrong', `Bearer test-secret-${run}`]) {
      const res = await call(auth)
      expect(res.status).toBe(401)
      expect(await res.text()).not.toContain(process.env.CRON_SECRET)
    }
  })

  it('accepts the right secret and runs the daily jobs; outside news stays off unless NEWS_SYNC_ENABLED=true', async () => {
    process.env.CRON_SECRET = `test-secret-${run}-0123456789`
    await payload.update({ collection: 'news-sources', id: sourceId, data: { enabled: false } })
    const res = await call(`Bearer ${process.env.CRON_SECRET}`)
    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ accounts: { expired: expect.any(Number) }, news: { status: 'off' } })
    await payload.update({ collection: 'news-sources', id: sourceId, data: { enabled: true } })
  })
})
