import { expect, test } from '@playwright/test'
import { getPayload, type Payload } from 'payload'

import { FAILED_LOGINS_PER_ADDRESS } from '../../src/auth/loginLimit.js'
import config from '../../src/payload.config.js'

/**
 * Access control through DIRECT API requests (REST; GraphQL is turned off and checked to stay off), not the interface (News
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

  test('GraphQL is turned off: no answer to anyone, signed in or not (Phase 1, K9)', async ({ request }) => {
    const query = { query: `{ allNews(locale: en, where: { title: { like: "${run}" } }, limit: 50) { docs { id status } } }` }
    const anonymous = await request.post(`${base}/api/graphql`, { data: query })
    expect(anonymous.status()).toBe(404)
    expect(await anonymous.text()).not.toContain(run)
    const login = await request.post(`${base}/api/users/login`, { data: reporter })
    expect(login.status()).toBe(200)
    const signedIn = await request.post(`${base}/api/graphql`, { data: query })
    expect(signedIn.status()).toBe(404)
    expect(await signedIn.text()).not.toContain(run)
    await request.post(`${base}/api/users/logout`)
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

  test('Payload\u2019s own forgot-password endpoints are the limited ones (Phase 1, K1)', async ({ request }) => {
    // Payload's built-in endpoint answers 200 to any text; the replacements check the address first,
    // which shows the request reached them (and so their limits) rather than the built-in.
    for (const collection of ['residents', 'users']) {
      const res = await request.post(`${base}/api/${collection}/forgot-password`, { data: { email: 'not-an-email' } })
      expect(res.status(), collection).toBe(400)
    }
    // The same answer for an unknown address as for any other.
    const unknown = await request.post(`${base}/api/users/forgot-password`, { data: { email: `api-none-${run}@test.local` } })
    expect(unknown.status()).toBe(200)
    expect(await unknown.json()).toEqual({ message: expect.any(String) })
  })

  test('leaving preview only returns to pages of this site (Phase 1, K3)', async ({ request }) => {
    const target = async (path: string) =>
      (await request.get(`${base}/next/exit-preview?path=${path}`, { maxRedirects: 0 })).headers()['location']
    expect(await target(encodeURIComponent('/en/about'))).toBe('/en/about')
    for (const attempt of ['/%5Cevil.example', '/%255Cevil.example', '//evil.example', 'https%3A%2F%2Fevil.example', '/%09/evil.example']) {
      expect(await target(attempt), attempt).toBe('/')
    }
  })

  test('sign-ins refused by the network limit are not written to the Audit Log (Phase 1, K7)', async ({ request }) => {
    const octet = () => Math.floor(Math.random() * 250) + 1
    const headers = { 'x-real-ip': `10.${octet()}.${octet()}.${octet()}` }
    const email = `api-flood-${run}@test.local`
    const attempt = () => request.post(`${base}/api/residents/login`, { headers, data: { email, password: `wrong-${run}` } })
    for (let i = 0; i < FAILED_LOGINS_PER_ADDRESS; i++) expect((await attempt()).status()).toBe(401)
    for (let i = 0; i < 3; i++) expect((await attempt()).status()).toBe(429)
    const logged = await payload.count({
      collection: 'audit-log',
      where: { and: [{ action: { equals: 'auth.login_failed' } }, { recordTitle: { equals: email } }] },
    })
    expect(logged.totalDocs).toBe(FAILED_LOGINS_PER_ADDRESS)
  })

  test('residents, notifications and the audit log are closed to anonymous REST and GraphQL', async ({ request }) => {
    for (const path of ['residents', 'notifications', 'audit-log', 'exports', 'payload-query-presets']) {
      const res = await request.get(`${base}/api/${path}`)
      const body = res.ok() ? await res.json() : { docs: [] }
      expect(body.docs ?? [], path).toHaveLength(0)
    }
    // GraphQL is off (K9): nothing comes back that way either.
    const gql = await request.post(`${base}/api/graphql`, { data: { query: '{ Residents { docs { email } } AuditLogs { docs { id } } }' } })
    expect(gql.status()).toBe(404)
    expect(await gql.text()).not.toContain('@')
  })
})
