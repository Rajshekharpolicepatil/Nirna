import { expect, type Page, test } from '@playwright/test'
import { getPayload, type Payload } from 'payload'

import config from '../../src/payload.config.js'

/**
 * A News Reporter in Payload's OWN admin, signed in as a real reporter: the dashboard's "My
 * articles" widget, the News list, Payload's Trash. Test accounts and articles are created here
 * and removed afterwards (local test DB only). Lists are opened with `locale=en` (the test
 * articles have English titles only).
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

const card = (page: Page, label: string) => page.locator('.card', { hasText: new RegExp(`(^|· )${label}$`) })
const rowOf = (page: Page, text: string) => page.locator('tbody tr', { hasText: text })
const statusOf = async (id: number) =>
  (await payload.find({ collection: 'news', trash: true, where: { id: { equals: id } }, depth: 0 })).docs[0]?.status

test.describe('Reporter in Payload’s admin', () => {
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

  test('lands on the dashboard: "My articles" with their own counts; the menu has News and Media only', async ({ page }) => {
    await signIn(page)
    await expect(page.getByRole('heading', { name: 'My articles', exact: true })).toBeVisible()
    await expect(card(page, 'Published').locator('.card__title')).toHaveText('1 · Published')
    await expect(card(page, 'Drafts').locator('.card__title')).toHaveText('1 · Drafts')
    await expect(card(page, 'Write a new article').locator('a.card__click')).toHaveAttribute(
      'href',
      '/admin/collections/news/create',
    )
    // Only what a reporter may use (the menu may be folded away on a phone).
    const nav = page.locator('nav')
    await expect(nav.locator('a[href="/admin/collections/news"]')).toHaveCount(1)
    await expect(nav.locator('a[href="/admin/collections/media"]')).toHaveCount(1)
    await expect(nav.locator('a[href="/admin/collections/pages"]')).toHaveCount(0)
    await expect(nav.locator('a[href="/admin/collections/news-sources"]')).toHaveCount(0)
    await expect(nav.locator('a[href="/admin/collections/users"]')).toHaveCount(0)
  })

  test('"Drafts" opens their own drafts in the News list; /reporter/dashboard forwards to the dashboard', async ({ page }) => {
    await signIn(page)
    const href = await card(page, 'Drafts').locator('a.card__click').getAttribute('href')
    expect(href).toMatch(/author.*=\d+/)
    expect(href).toMatch(/status.*=draft/)
    await page.goto(`${base}${href}&locale=en`)
    await expect(rowOf(page, `My draft ${run}`)).toBeVisible()
    await expect(rowOf(page, `My published ${run}`)).toHaveCount(0)
    await expect(rowOf(page, `Someone else ${run}`)).toHaveCount(0)

    await page.goto(`${base}/reporter/dashboard`)
    await expect(page).toHaveURL(`${base}/admin`)
    await expect(page.getByRole('heading', { name: 'My articles', exact: true })).toBeVisible()
  })

  test('deleting asks first and moves it to the Trash; restoring is for the Super Admin', async ({ page }) => {
    await signIn(page)
    const mine = newsIds[0]!
    // From the article's own page (its ⋮ menu) — the same on a computer and on a phone. (On a
    // phone, Payload's list offers bulk Delete only to accounts that may delete permanently.)
    await page.goto(`${base}/admin/collections/news/${mine}?locale=en`)
    const askToDelete = async () => {
      await page.locator('.doc-controls__popup .popup-button').click()
      await page.locator('.popup-button-list__button', { hasText: /^Delete$/ }).click()
      const dialog = page.locator('.confirmation-modal').filter({ hasText: /move the Village update .+ to the trash/ })
      await expect(dialog).toBeVisible()
      return dialog
    }
    await (await askToDelete()).getByRole('button', { name: 'Cancel' }).click()
    expect(await statusOf(mine)).toBe('draft')
    await (await askToDelete()).getByRole('button', { name: 'Confirm' }).click()
    await expect.poll(() => statusOf(mine)).toBe('deleted')

    // It is in Payload's Trash; only the Super Admin can bring it back or delete it for good.
    await page.goto(`${base}/admin/collections/news/trash?locale=en&search=${encodeURIComponent(`My draft ${run}`)}`)
    await expect(rowOf(page, `My draft ${run}`)).toBeVisible()
    await page.goto(`${base}/admin/collections/news/trash/${mine}?locale=en`)
    await expect(page.getByRole('button', { name: /Delete permanently/ })).toHaveCount(0)
    await page.locator('.doc-controls').getByRole('button', { name: 'Restore', exact: true }).click()
    await page.locator('.confirmation-modal').getByRole('button', { name: 'Confirm' }).click()
    await expect(page.getByText('Only the Super Admin can restore deleted articles.')).toBeVisible()
    expect(await statusOf(mine)).toBe('deleted')
  })

  test("cannot change another reporter's article through the API", async ({ page }) => {
    await signIn(page)
    const theirs = newsIds[2]
    const res = await page.request.patch(`${base}/api/news/${theirs}`, {
      data: { title: 'Hijacked', status: 'unpublished' },
    })
    expect(res.status()).toBeGreaterThanOrEqual(400)
  })
})
