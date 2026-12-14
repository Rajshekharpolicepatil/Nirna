import { expect, type Page, test } from '@playwright/test'
import { getPayload, type Payload } from 'payload'

import config from '../../src/payload.config.js'

/**
 * The Super Admin's News and reporter management in Payload's OWN admin screens: dashboard
 * widgets, the News list with saved views, Payload's Trash, "Sync now" above the News Sources
 * list, and reporters in the Users list with their articles on the account page. Accounts,
 * sources and articles are created here and removed afterwards (local test database).
 *
 * Lists are opened with `locale=en`: these test articles have English titles only, and the admin
 * shows missing Kannada text as missing (no fallback, requirements §7.4).
 */
const base = process.env.E2E_BASE_URL || 'http://localhost:3100'
const run = `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
const admin = { email: `e2e-admin-${run}@test.local`, password: 'Jackfruit-river-72!Q' }
const reporter = { email: `e2e-rep-${run}@test.local`, password: 'Banyan-hill-38!Wz' }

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

/** A row of Payload's list table. */
const rowOf = (page: Page, text: string) => page.locator('tbody tr', { hasText: text })

/** Payload's own select field: open it and pick an option. */
async function choose(page: Page, field: string, option: string) {
  await page.locator(`#field-${field} .rs__control`).click()
  await page.locator('.rs__option', { hasText: new RegExp(`^${option}$`) }).click()
}

/** Tick one row, then use a button of Payload's selection bar and confirm its dialog. */
async function onSelected(page: Page, text: string, button: 'Delete' | 'Restore', dialogText: RegExp) {
  await rowOf(page, text).locator('input[type="checkbox"]').check()
  await page.locator('.list-selection').getByRole('button', { name: button, exact: true }).click()
  const dialog = page.locator('.confirmation-modal').filter({ hasText: dialogText })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: 'Confirm' }).click()
}

test.describe('News and reporters in Payload’s admin (Super Admin)', () => {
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

  test('dashboard: Payload widgets whose cards open the filtered lists', async ({ page }) => {
    await signIn(page, admin)
    await expect(page.getByRole('heading', { name: 'Accounts', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Village Updates overview', exact: true })).toBeVisible()
    await expect(page.locator('.card', { hasText: /· News Reporters$/ }).locator('a.card__click')).toHaveAttribute(
      'href',
      /\/admin\/collections\/users\?.*role.*=reporter/,
    )
    const pending = page.locator('.card', { hasText: /· Pending review$/ }).locator('a.card__click')
    await expect(pending).toHaveAttribute('href', /\/admin\/collections\/news\?.*status.*=pending-review/)
    await pending.click()
    await expect(page).toHaveURL(/\/admin\/collections\/news\?.*pending-review/)
  })

  test('News list: the "Pending review" saved view, then approving with Publish', async ({ page }) => {
    await signIn(page, admin)
    await page.goto(`${base}/admin/collections/news?locale=en`)
    await page.getByRole('button', { name: 'Select Preset' }).click()
    await page.locator('.list-drawer').getByRole('button', { name: 'Pending review', exact: true }).click()
    await expect(page).toHaveURL(/preset=/)
    await page.getByPlaceholder(/Search by/).fill(run)
    await expect(rowOf(page, `External item ${run}`)).toBeVisible()
    await expect(rowOf(page, `Reporter story ${run}`)).toHaveCount(0)
    // Payload remembers the chosen view for each person: clear it again (the ✕ on the view).
    await page.locator('#clear-preset').click()
    await expect(page).not.toHaveURL(/preset=/)

    await page.goto(`${base}/admin/collections/news/${external}?locale=en`)
    await page.locator('#action-save').click() // Payload's Publish button (the Status field is read-only since Stage U3)
    await expect.poll(async () => (await statusOf(external))?.status).toBe('published')
    expect((await statusOf(external))?.author ?? null).toBeNull()
  })

  test('Delete → Payload’s Trash → Restore (as unpublished) → Delete permanently', async ({ page }) => {
    await signIn(page, admin)
    await page.goto(`${base}/admin/collections/news?locale=en&search=${encodeURIComponent(`Admin draft ${run}`)}`)
    await onSelected(page, `Admin draft ${run}`, 'Delete', /move 1 Village update to the trash/)
    await expect.poll(async () => (await statusOf(draft))?.status).toBe('deleted')

    await page.goto(`${base}/admin/collections/news/trash?locale=en&search=${encodeURIComponent(`Admin draft ${run}`)}`)
    await onSelected(page, `Admin draft ${run}`, 'Restore', /restore 1 Village update/)
    await expect.poll(async () => (await statusOf(draft))?.status).toBe('unpublished')

    // Trash it again, then remove it for good from the Trash.
    await payload.update({ collection: 'news', id: draft, data: { deletedAt: new Date().toISOString() } })
    await page.goto(`${base}/admin/collections/news/trash?locale=en&search=${encodeURIComponent(`Admin draft ${run}`)}`)
    await onSelected(page, `Admin draft ${run}`, 'Delete', /permanently delete 1 Village update/)
    await expect.poll(async () => statusOf(draft)).toBeUndefined()
  })

  // December 2026: outside news is switched off and the News Sources / Sync History screens are
  // hidden (Village Updates). Kept for when NEWS_SYNC_ENABLED is turned back on with the screens.
  test.skip('"Sync now" above the News Sources and Sync History lists', async ({ page }) => {
    await signIn(page, admin)
    await page.goto(`${base}/admin/collections/news-sources?search=${run}`)
    await expect(rowOf(page, `Test feed ${run}`)).toBeVisible()
    await page.getByRole('button', { name: 'Sync now' }).click()
    await expect(page.getByText(/No sources are enabled|source\(s\) checked|already running/).first()).toBeVisible({
      timeout: 90_000,
    })
    await page.goto(`${base}/admin/collections/news-sync-logs`)
    await expect(page.getByRole('button', { name: 'Sync now' })).toBeVisible()
  })

  test('SEO tab (Payload SEO plugin): Auto-generate, Google preview, and the saved title on the website', async ({ page }) => {
    await signIn(page, admin)
    await page.goto(`${base}/admin/collections/news/${reporterArticle}?locale=en`)
    await page.getByRole('button', { name: 'SEO', exact: true }).click()
    const titleField = page.locator('.plugin-seo__field', { has: page.locator('label[for="field-seo__title"]') })
    await titleField.getByRole('button', { name: 'Auto-generate' }).click()
    await expect(page.locator('#field-seo__title')).toHaveValue(new RegExp(`^Reporter story ${run}`))
    // The preview shows the article's real public address.
    const slug = (await statusOf(reporterArticle))?.slug
    await expect(page.locator(`a[href$="/en/news/${slug}"]`).first()).toBeVisible()

    await page.locator('#field-seo__title').fill(`SEO title ${run}`)
    await page.locator('#action-save').click()
    await expect
      .poll(async () => (await payload.findByID({ collection: 'news', id: reporterArticle, locale: 'en', depth: 0 })).seo?.title)
      .toBe(`SEO title ${run}`)

    await page.goto(`${base}/en/news/${slug}`)
    await expect(page).toHaveTitle(new RegExp(`^SEO title ${run}`))
    const graphs = await page.locator('script[type="application/ld+json"]').allTextContents()
    const nodes = graphs.flatMap((g) => (JSON.parse(g)['@graph'] ?? []) as { '@type': string; headline?: string }[])
    expect(nodes.find((n) => n['@type'] === 'NewsArticle')?.headline).toBe(`Reporter story ${run}`)
    expect(nodes.map((n) => n['@type'])).toEqual(expect.arrayContaining(['WebSite', 'Organization', 'BreadcrumbList']))
  })

  test('Reporters: the Users list, their articles on the account page, deactivate', async ({ page }) => {
    await signIn(page, admin)
    // The old /admin/reporters address opens the Users list filtered to reporters.
    await page.goto(`${base}/admin/reporters`)
    await expect(page).toHaveURL(/\/admin\/collections\/users\?.*reporter/)
    await page.goto(`${base}/admin/collections/users?search=${encodeURIComponent(reporter.email)}`)
    const row = rowOf(page, reporter.email)
    await expect(row).toContainText('News Reporter')
    await expect(row).toContainText('Active')

    await page.goto(`${base}/admin/collections/users/${reporterId}?locale=en`)
    await expect(page.locator('#field-articles')).toContainText(`Reporter story ${run}`)
    await choose(page, 'accountStatus', 'Deactivated')
    await page.locator('#action-save').click()
    await expect
      .poll(async () => (await payload.findByID({ collection: 'users', id: reporterId, depth: 0 })).accountStatus)
      .toBe('deactivated')
    await payload.update({ collection: 'users', id: reporterId, data: { accountStatus: 'active' } })
  })

  test('account ⋮ menu: "Sign out everywhere" asks first, then ends the person’s sessions', async ({ page }) => {
    // The reporter signs in somewhere else first.
    await payload.login({ collection: 'users', data: reporter })
    const sessions = async () =>
      ((await payload.db.findOne<{ id: number; sessions?: unknown[] }>({ collection: 'users', where: { id: { equals: reporterId } } }))?.sessions ?? [])
        .length
    expect(await sessions()).toBeGreaterThan(0)

    await signIn(page, admin)
    await page.goto(`${base}/admin/collections/users/${reporterId}`)
    await page.locator('.doc-controls__popup .popup-button').click()
    await page.locator('.popup-button-list__button', { hasText: 'Sign out everywhere' }).click()
    const dialog = page.locator('.confirmation-modal').filter({ hasText: 'Sign out everywhere?' })
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Sign out everywhere' }).click()
    await expect(page.getByText('Signed out everywhere. They must sign in again.')).toBeVisible()
    expect(await sessions()).toBe(0)
  })

  test('a reporter cannot open News Sources or the Users list', async ({ page }) => {
    await signIn(page, reporter)
    for (const path of ['/admin/collections/news-sources', '/admin/reporters', '/admin/collections/users']) {
      await page.goto(`${base}${path}`)
      await expect(page.getByText('Nothing found'), path).toBeVisible()
    }
    expect(reporterArticle).toBeGreaterThan(0)
  })
})
