import { expect, test } from '@playwright/test'
import { getPayload, type Payload } from 'payload'

import config from '../../src/payload.config.js'

/**
 * Access control through DIRECT API requests (REST and GraphQL), not the interface (News
 * stage 9). Test accounts and articles are created here and removed afterwards.
 */
const base = process.env.E2E_BASE_URL || 'http://localhost:3100'
const run = `q${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
const reporter = { email: `api-rep-${run}@test.local`, password: `pw-${run}-Api!1` }
let payload: Payload
let reporterId = 0
let otherId = 0
const ids = { published: 0, draft: 0, mine: 0, others: 0 }

test.describe('Direct API access', () => {
  test.describe.configure({ mode: 'serial', timeout: 120_000 })

  test.beforeAll(async () => {
    test.setTimeout(120_000)
    payload = await getPayload({ config })
    reporterId = (await payload.create({ collection: 'users', data: { ...reporter, name: 'API Reporter', role: 'reporter', accountStatus: 'active', coverageLocation: 'nirna' } })).id
    otherId = (
      await payload.create({
        collection: 'users',
        data: { email: `api-other-${run}@test.local`, password: `pw-${run}-Oth!1`, name: 'Other', role: 'reporter', accountStatus: 'active', coverageLocation: 'nirna' },
      })
    ).id
    const mk = async (data: Record<string, unknown>) =>
      (await payload.create({ collection: 'news', locale: 'en', data: { category: 'village', coverageLocation: 'nirna', newsOrigin: 'reporter', ...data } as never })).id
    ids.published = await mk({ title: `API published ${run}`, status: 'published', author: otherId })
    ids.draft = await mk({ title: `API draft ${run}`, status: 'draft', author: otherId })
    ids.mine = await mk({ title: `API mine ${run}`, status: 'draft', author: reporterId })
    ids.others = ids.published
  })

  test.afterAll(async () => {
    for (const id of Object.values(ids)) await payload.delete({ collection: 'news', id, trash: true }).catch(() => undefined)
    for (const id of [reporterId, otherId]) await payload.delete({ collection: 'users', id }).catch(() => undefined)
  })

  test('anonymous REST: published news only; nothing private; no writes', async ({ request }) => {
    const list = await (await request.get(`${base}/api/news?locale=en&where[title][like]=${run}&limit=50`)).json()
    expect(list.docs.map((d: { id: number }) => d.id)).toEqual([ids.published])
    expect((await request.get(`${base}/api/news/${ids.draft}`)).status()).toBeGreaterThanOrEqual(400)
    for (const path of ['news-sources', 'news-sync-logs', 'audit-log', 'content-submissions', 'users']) {
      expect((await request.get(`${base}/api/${path}`)).status(), path).toBe(403)
    }
    expect((await request.post(`${base}/api/news`, { data: { title: 'x' } })).status()).toBe(403)
    expect((await request.patch(`${base}/api/news/${ids.published}`, { data: { title: 'x' } })).status()).toBe(403)
  })

  test('anonymous GraphQL cannot list drafts', async ({ request }) => {
    const res = await request.post(`${base}/api/graphql`, {
      data: { query: `{ allNews(locale: en, where: { title: { like: "${run}" } }, limit: 50) { docs { id status } } }` },
    })
    const body = await res.json()
    // Must be a real answer (a wrong query would return errors and no articles, proving nothing).
    expect(body.errors).toBeUndefined()
    const docs: { id: number; status: string }[] = body.data.allNews.docs
    expect(docs.map((d) => d.id)).toEqual([ids.published])
    expect(docs.every((d) => d.status === 'published')).toBe(true)
  })

  test("signed-in reporter: own article only; can't take ownership, purge, or touch configuration", async ({ request }) => {
    const login = await request.post(`${base}/api/users/login`, { data: reporter })
    expect(login.ok()).toBe(true)
    const { token } = await login.json()
    const auth = { Authorization: `JWT ${token}` }

    // Someone else's article: refused.
    expect((await request.patch(`${base}/api/news/${ids.others}`, { headers: auth, data: { title: 'Hijack' } })).status()).toBe(403)
    // Own article: allowed, but forged ownership/origin is ignored.
    const own = await request.patch(`${base}/api/news/${ids.mine}?locale=en`, {
      headers: auth,
      data: { title: `API mine edited ${run}`, author: otherId, newsOrigin: 'external_api' },
    })
    expect(own.ok()).toBe(true)
    const saved = await payload.findByID({ collection: 'news', id: ids.mine, depth: 0 })
    expect(saved.author).toBe(reporterId)
    expect(saved.newsOrigin).toBe('reporter')
    // Permanent delete: refused.
    expect((await request.delete(`${base}/api/news/${ids.mine}`, { headers: auth })).status()).toBe(403)
    // Configuration and history: refused.
    expect((await request.get(`${base}/api/news-sources`, { headers: auth })).status()).toBe(403)
    expect((await request.get(`${base}/api/audit-log`, { headers: auth })).status()).toBe(403)
    expect((await request.post(`${base}/api/users`, { headers: auth, data: { email: `x-${run}@test.local`, password: 'x-Passw0rd!', name: 'x', role: 'super-admin' } })).status()).toBe(403)
    // Own role cannot be raised.
    await request.patch(`${base}/api/users/${reporterId}`, { headers: auth, data: { role: 'super-admin', accountStatus: 'active' } })
    expect((await payload.findByID({ collection: 'users', id: reporterId, depth: 0 })).role).toBe('reporter')
  })

  test('visitors who are not signed in cannot open reporter or admin screens', async ({ page }) => {
    for (const path of ['/reporter/dashboard', '/admin/reporter', '/admin/news', '/admin/reporters']) {
      await page.goto(`${base}${path}`)
      await expect(page, path).toHaveURL(/\/admin\/login/)
    }
  })

  test('the scheduled endpoint refuses callers without the secret', async ({ request }) => {
    expect((await request.get(`${base}/api/news-sync`)).status()).toBe(401)
    expect((await request.get(`${base}/api/news-sync`, { headers: { Authorization: 'Bearer guess-guess-guess-guess' } })).status()).toBe(401)
  })

  test('a failed admin sign-in is recorded in the Audit Log, without the password', async ({ request }) => {
    const wrong = `wrong-${run}`
    const res = await request.post(`${base}/api/users/login`, { data: { email: reporter.email, password: wrong } })
    expect(res.status()).toBe(401)
    await expect
      .poll(async () =>
        (
          await payload.find({
            collection: 'audit-log',
            where: { and: [{ action: { equals: 'auth.login_failed' } }, { recordTitle: { equals: reporter.email } }] },
            limit: 5,
            depth: 0,
          })
        ).docs,
      )
      .toHaveLength(1)
    const entry = (await payload.find({ collection: 'audit-log', where: { recordTitle: { equals: reporter.email } }, limit: 5 })).docs
    expect(JSON.stringify(entry)).not.toContain(wrong)
  })

  test('residents, notifications and the audit log are closed to anonymous REST and GraphQL', async ({ request }) => {
    for (const path of ['residents', 'notifications', 'audit-log', 'exports', 'payload-query-presets']) {
      const res = await request.get(`${base}/api/${path}`)
      const body = res.ok() ? await res.json() : { docs: [] }
      expect(body.docs ?? [], path).toHaveLength(0)
    }
    const gql = await request.post(`${base}/api/graphql`, { data: { query: '{ Residents { docs { email } } AuditLogs { docs { id } } }' } })
    const json = await gql.json()
    expect(JSON.stringify(json.data ?? {})).not.toContain('@')
  })
})
