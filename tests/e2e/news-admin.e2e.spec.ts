import { expect, type Page, test } from '@playwright/test'
import { getPayload, type Payload } from 'payload'

import config from '../../src/payload.config.js'

/**
 * Super Admin News Management (/admin/news) and Reporter Management (/admin/reporters),
 * News stage 5. Accounts, sources and articles are created here and removed afterwards.
 */
const base = process.env.E2E_BASE_URL || 'http://localhost:3100'
const run = `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
const admin = { email: `e2e-admin-${run}@test.local`, password: `pw-${run}-Adm!1` }
const reporter = { email: `e2e-rep-${run}@test.local`, password: `pw-${run}-Rep!1` }

let payload: Payload
const ids = { users: [] as number[], news: [] as number[], sources: [] as number[] }
let reporterId = 0
let external = 0
let reporterArticle = 0
let draft = 0

async function signIn(page: Page, who: { email: string; password: string }) {
  await page.goto(`${base}/admin/login`)
  await page.fill('#field-email', who.email)
  await page.fill('#field-password', who.password)
  await page.click('button[type="submit"]')
  await page.waitForURL(`${base}/admin`, { timeout: 90_000 })
}

const statusOf = async (id: number) =>
  (await payload.find({ collection: 'news', trash: true, where: { id: { equals: id } }, depth: 0 })).docs[0]

test.describe('News Management (Super Admin)', () => {
  test.describe.configure({ mode: 'serial', timeout: 150_000 })

  test.beforeAll(async () => {
    test.setTimeout(150_000)
    payload = await getPayload({ config })
    const a = await payload.create({
      collection: 'users',
      data: { ...admin, name: 'E2E Admin', role: 'super-admin', accountStatus: 'active' },
    })
    const r = await payload.create({
      collection: 'users',
      data: { ...reporter, name: `Ravi ${run}`, role: 'reporter', accountStatus: 'active', coverageLocation: 'bidar' },
    })
    ids.users.push(a.id, r.id)
    reporterId = r.id
    const source = await payload.create({
      collection: 'news-sources',
      data: { name: `Test feed ${run}`, provider: 'rss', feedUrl: 'https://example.com/feed.xml', trustLevel: 'official', contentUsage: 'headline-link' },
    })
    ids.sources.push(source.id)
    const mk = async (data: Record<string, unknown>) => {
      const doc = await payload.create({
        collection: 'news',
        locale: 'en',
        data: { category: 'village', coverageLocation: 'nirna', ...data } as never,
      })
      ids.news.push(doc.id)
      return doc.id
    }
    reporterArticle = await mk({ title: `Reporter story ${run}`, status: 'published', newsOrigin: 'reporter', author: r.id })
    external = await mk({
      title: `External item ${run}`,
      status: 'pending-review',
      newsOrigin: 'official_rss',
      sourceName: 'Example Feed',
      originalArticleUrl: `https://example.com/${run}`,
      externalSource: source.id,
      sourcePermissionStatus: 'headline-link',
    })
    draft = await mk({ title: `Admin draft ${run}`, status: 'draft', newsOrigin: 'admin', author: a.id })
  })

  test.afterAll(async () => {
    for (const id of ids.news) await payload.delete({ collection: 'news', id, trash: true }).catch(() => undefined)
    for (const id of ids.sources) await payload.delete({ collection: 'news-sources', id }).catch(() => undefined)
    for (const id of ids.users) await payload.delete({ collection: 'users', id }).catch(() => undefined)
  })

  test('one area with every tab; reporter and external news side by side', async ({ page }) => {
    await signIn(page, admin)
    await page.goto(`${base}/admin/news?q=${run}`)
    for (const tab of ['All News', 'Reporter News', 'External News', 'Pending Review', 'Published', 'Drafts', 'Unpublished', 'Deleted', 'News Sources', 'Sync History']) {
      await expect(page.getByRole('link', { name: new RegExp(`^${tab}`) })).toBeVisible()
    }
    const table = page.locator('.nnm-table')
    await expect(table.locator('.nnm-title', { hasText: `Reporter story ${run}` })).toBeVisible()
    await expect(table.locator('.nnm-title', { hasText: `External item ${run}` })).toBeVisible()
    await expect(table.getByText(`Ravi ${run}`)).toBeVisible() // author shown for reporter news
    await expect(table.getByText('Example Feed')).toBeVisible() // source shown for external news
  })

  test('Pending Review: approve publishes the external article (no NIRNA author added)', async ({ page }) => {
    await signIn(page, admin)
    await page.goto(`${base}/admin/news?tab=pending&q=${run}`)
    const row = page.locator('tr', { hasText: `External item ${run}` })
    await row.getByRole('button', { name: 'Approve' }).click()
    await page.getByRole('dialog', { name: 'Approve and publish?' }).getByRole('button', { name: 'Approve' }).click()
    await expect(row).toHaveCount(0)
    await expect.poll(async () => (await statusOf(external))?.status).toBe('published')
    const doc = await statusOf(external)
    expect(doc?.author ?? null).toBeNull()
  })

  test('Delete → Deleted tab → Restore (as unpublished) → Delete permanently', async ({ page }) => {
    await signIn(page, admin)
    await page.goto(`${base}/admin/news?tab=drafts&q=${run}`)
    await page.locator('tr', { hasText: `Admin draft ${run}` }).getByRole('button', { name: 'Delete' }).click()
    await page.getByRole('dialog', { name: 'Delete this news article?' }).getByRole('button', { name: 'Delete Article' }).click()
    await expect(page.locator('tr', { hasText: `Admin draft ${run}` })).toHaveCount(0)
    await expect.poll(async () => (await statusOf(draft))?.status).toBe('deleted')

    await page.goto(`${base}/admin/news?tab=deleted&q=${run}`)
    await page.locator('tr', { hasText: `Admin draft ${run}` }).getByRole('button', { name: 'Restore' }).click()
    await expect(page.locator('tr', { hasText: `Admin draft ${run}` })).toHaveCount(0)
    await expect.poll(async () => (await statusOf(draft))?.status).toBe('unpublished')

    // Trash it again, then remove for good.
    await payload.update({ collection: 'news', id: draft, data: { deletedAt: new Date().toISOString() } })
    await page.goto(`${base}/admin/news?tab=deleted&q=${run}`)
    await page.locator('tr', { hasText: `Admin draft ${run}` }).getByRole('button', { name: 'Delete permanently' }).click()
    await page.getByRole('dialog', { name: 'Delete permanently?' }).getByRole('button', { name: 'Delete permanently' }).click()
    await expect(page.locator('tr', { hasText: `Admin draft ${run}` })).toHaveCount(0)
    await expect.poll(async () => statusOf(draft)).toBeUndefined()
  })

  test('News Sources and Sync History tabs', async ({ page }) => {
    await signIn(page, admin)
    await page.goto(`${base}/admin/news?tab=sources`)
    await expect(page.locator('tr', { hasText: `Test feed ${run}` })).toBeVisible()
    await expect(page.getByRole('link', { name: '+ Add source' })).toBeVisible()
    await page.goto(`${base}/admin/news?tab=sync`)
    await expect(page.getByRole('region', { name: 'Sync History' })).toBeVisible()
  })

  test('Sync Now runs and reports (no sources enabled in the test database)', async ({ page }) => {
    await signIn(page, admin)
    await page.goto(`${base}/admin/news?tab=sync`)
    await page.getByRole('button', { name: 'Sync Now' }).click()
    await expect(page.locator('.nnm-sync-result')).toContainText(/No sources are enabled|source\(s\) checked|already running/)
    await expect(page.locator('tr', { hasText: 'All sources' }).first()).toBeVisible()
  })

  test('Reporters: list, view articles, deactivate', async ({ page }) => {
    await signIn(page, admin)
    await page.goto(`${base}/admin/reporters?q=${run}`)
    const row = page.locator('tr', { hasText: `Ravi ${run}` })
    await expect(row).toContainText('Bidar')
    await expect(row).toContainText('Active')
    await expect(row.getByRole('link', { name: 'Articles' })).toHaveAttribute('href', `/admin/news?tab=all&author=${reporterId}`)
    await row.getByRole('button', { name: 'Deactivate' }).click()
    await page.getByRole('dialog', { name: 'Deactivate this reporter?' }).getByRole('button', { name: 'Deactivate' }).click()
    await expect(row).toContainText('Inactive')
    const u = await payload.findByID({ collection: 'users', id: reporterId, depth: 0 })
    expect(u.accountStatus).toBe('inactive')
    await payload.update({ collection: 'users', id: reporterId, data: { accountStatus: 'active' } })
  })

  test('a reporter cannot open News Management or Reporters', async ({ page }) => {
    await signIn(page, reporter)
    await page.goto(`${base}/admin/news`)
    await expect(page).toHaveURL(/\/admin\/reporter$/)
    await page.goto(`${base}/admin/reporters`)
    await expect(page).toHaveURL(/\/admin\/reporter$/)
    expect(reporterArticle).toBeGreaterThan(0)
  })
})
