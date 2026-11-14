import { expect, type Page, test } from '@playwright/test'
import { getPayload, type Payload } from 'payload'

import config from '../../src/payload.config.js'

/**
 * Reporter Dashboard in the admin panel (News stage 4), signed in as a real reporter.
 * Test accounts and articles are created here and removed afterwards (local test DB only).
 */
const base = process.env.E2E_BASE_URL || 'http://localhost:3100'
const run = `r${Date.now().toString(36)}`
const reporter = { email: `e2e-reporter-${run}@test.local`, password: `pw-${run}-Rep!1` }
const other = { email: `e2e-other-${run}@test.local`, password: `pw-${run}-Oth!1` }

let payload: Payload
const userIds: number[] = []
const newsIds: number[] = []

async function signIn(page: Page) {
  await page.goto(`${base}/admin/login`)
  await page.fill('#field-email', reporter.email)
  await page.fill('#field-password', reporter.password)
  await page.click('button[type="submit"]')
  await page.waitForURL(`${base}/admin`, { timeout: 90_000 })
}

test.describe('Reporter Dashboard', () => {
  test.describe.configure({ mode: 'serial', timeout: 150_000 })

  test.beforeAll(async () => {
    test.setTimeout(150_000)
    payload = await getPayload({ config })
    for (const [u, name] of [
      [reporter, 'Asha Reporter'],
      [other, 'Other Reporter'],
    ] as const) {
      const created = await payload.create({
        collection: 'users',
        data: { ...u, name, role: 'reporter', accountStatus: 'active', coverageLocation: 'nirna' },
      })
      userIds.push(created.id)
    }
    const mk = async (author: number, title: string, status: 'draft' | 'published') => {
      const doc = await payload.create({
        collection: 'news',
        locale: 'en',
        data: {
          title,
          status,
          category: 'village',
          coverageLocation: 'nirna',
          newsOrigin: 'reporter',
          author,
        } as never,
      })
      newsIds.push(doc.id)
    }
    await mk(userIds[0]!, `My draft ${run}`, 'draft')
    await mk(userIds[0]!, `My published ${run}`, 'published')
    await mk(userIds[1]!, `Someone else ${run}`, 'published')
  })

  test.afterAll(async () => {
    for (const id of newsIds) await payload.delete({ collection: 'news', id, trash: true }).catch(() => undefined)
    for (const id of userIds) await payload.delete({ collection: 'users', id }).catch(() => undefined)
  })

  test('lands on their dashboard with counts and only their own articles', async ({ page }) => {
    await signIn(page)
    await expect(page.getByRole('heading', { name: 'Welcome, Asha Reporter' })).toBeVisible()
    await expect(page.getByRole('link', { name: '+ Create New Article' })).toHaveAttribute(
      'href',
      '/admin/collections/news/create',
    )
    const stat = (label: string) =>
      page.locator('.nrd-stat').filter({ has: page.locator('dt', { hasText: new RegExp(`^${label}$`) }) }).locator('dd')
    await expect(stat('Published')).toHaveText('1')
    await expect(stat('Drafts')).toHaveText('1')
    await expect(page.getByText(`My draft ${run}`)).toBeVisible()
    await expect(page.getByText(`Someone else ${run}`)).toHaveCount(0)
    // Menu: News and Media only (no Pages, Users, sources…).
    const nav = page.locator('nav')
    await expect(nav.getByRole('link', { name: 'My dashboard' })).toBeVisible()
    await expect(nav.getByRole('link', { name: 'Pages', exact: true })).toHaveCount(0)
    await expect(nav.getByRole('link', { name: 'News sources' })).toHaveCount(0)
  })

  test('/reporter/dashboard forwards to the dashboard', async ({ page }) => {
    await signIn(page)
    await page.goto(`${base}/reporter/dashboard`)
    await expect(page).toHaveURL(/\/admin\/reporter$/)
    await expect(page.getByRole('heading', { name: 'Welcome, Asha Reporter' })).toBeVisible()
  })

  test('delete asks first, Cancel keeps it, Delete Article removes it and updates counts', async ({ page }) => {
    await signIn(page)
    const card = page.locator('.nrd-card', { hasText: `My draft ${run}` })
    await card.getByRole('button', { name: 'Delete' }).click()
    const dialog = page.getByRole('dialog', { name: 'Delete this news article?' })
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('immediately disappear from the public NIRNA website')
    await dialog.getByRole('button', { name: 'Cancel' }).click()
    await expect(dialog).toBeHidden()
    await expect(card).toBeVisible()

    await card.getByRole('button', { name: 'Delete' }).click()
    await dialog.getByRole('button', { name: 'Delete Article' }).click()
    await expect(page.locator('.nrd-notice--ok')).toContainText('was deleted')
    const stat = (label: string) =>
      page.locator('.nrd-stat').filter({ has: page.locator('dt', { hasText: new RegExp(`^${label}$`) }) }).locator('dd')
    await expect(stat('Drafts')).toHaveText('0')
    await expect(stat('Deleted')).toHaveText('1')
    await page.getByRole('tab', { name: /Deleted Items/ }).click()
    const deletedCard = page.locator('.nrd-card', { hasText: `My draft ${run}` })
    await expect(deletedCard).toBeVisible()
    // Read-only: no Edit / Delete on deleted items.
    await expect(deletedCard.getByRole('button', { name: 'Delete' })).toHaveCount(0)
  })

  test("cannot open another reporter's article through the API", async ({ page }) => {
    await signIn(page)
    const theirs = newsIds[2]
    const res = await page.request.patch(`${base}/api/news/${theirs}`, {
      data: { title: 'Hijacked', status: 'unpublished' },
    })
    expect(res.status()).toBeGreaterThanOrEqual(400)
  })
})
