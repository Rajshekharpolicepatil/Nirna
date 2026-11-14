import { expect, test } from '@playwright/test'
import { getPayload, type Payload } from 'payload'

import config from '../../src/payload.config.js'

/**
 * Public News pages (News stage 8): visibility rules, external labelling, language handling,
 * location pages and search. Sample articles are created here and removed afterwards.
 */
const run = `w${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
let payload: Payload
const ids: number[] = []
const T = (s: string) => `${s} ${run}`

test.describe('Public News', () => {
  test.describe.configure({ mode: 'serial', timeout: 120_000 })

  test.beforeAll(async () => {
    test.setTimeout(120_000)
    payload = await getPayload({ config })
    const mk = async (locale: 'en' | 'kn', data: Record<string, unknown>) => {
      const d = await payload.create({ collection: 'news', locale, data: { category: 'village', coverageLocation: 'nirna', newsOrigin: 'admin', ...data } as never })
      ids.push(d.id)
      return d
    }
    await mk('en', { title: T('Published village story'), slug: `pub-${run}`, status: 'published', summary: 'Sample published summary.' })
    await mk('en', { title: T('Draft story'), slug: `draft-${run}`, status: 'draft' })
    await mk('en', { title: T('Pending external story'), slug: `pending-${run}`, status: 'pending-review', newsOrigin: 'external_api', sourceName: 'Example Publisher' })
    await mk('en', { title: T('Unpublished story'), slug: `unpub-${run}`, status: 'unpublished' })
    const deleted = await mk('en', { title: T('Deleted story'), slug: `del-${run}`, status: 'published' })
    await payload.update({ collection: 'news', id: deleted.id, data: { deletedAt: new Date().toISOString() } })
    await mk('en', {
      title: T('External Bidar story'),
      slug: `ext-${run}`,
      status: 'published',
      newsOrigin: 'external_api',
      sourceName: 'Example Publisher',
      originalArticleUrl: `https://example.com/${run}`,
      sourcePermissionStatus: 'headline-link',
      coverageLocation: 'bidar',
    })
    await mk('kn', { title: `ಕನ್ನಡ ಮಾತ್ರ ${run}`, slug: `kn-${run}`, status: 'published' })
  })

  test.afterAll(async () => {
    for (const id of ids) await payload.delete({ collection: 'news', id, trash: true }).catch(() => undefined)
  })

  test('the portal lists published articles only', async ({ page }) => {
    await page.goto(`/en/news?q=${run}`)
    const main = page.locator('main')
    await expect(main.getByRole('link', { name: T('Published village story') })).toBeVisible()
    await expect(main.getByRole('link', { name: T('External Bidar story') })).toBeVisible()
    for (const hidden of ['Draft story', 'Pending external story', 'Unpublished story', 'Deleted story']) {
      await expect(main.getByText(T(hidden))).toHaveCount(0)
    }
  })

  test('drafts, pending, unpublished and deleted articles are not reachable by address', async ({ page }) => {
    for (const slug of [`draft-${run}`, `pending-${run}`, `unpub-${run}`, `del-${run}`]) {
      const res = await page.goto(`/en/news/${slug}`)
      expect(res?.status(), slug).toBe(404)
    }
    expect((await page.goto(`/en/news/pub-${run}`))?.status()).toBe(200)
  })

  test('external articles are labelled and link to the original publisher', async ({ page }) => {
    await page.goto(`/en/news/ext-${run}`)
    await expect(page.getByText('External source').first()).toBeVisible()
    await expect(page.getByText(/not NIRNA’s own reporting/)).toBeVisible()
    const original = page.getByRole('link', { name: /Read the full article — Example Publisher/ })
    await expect(original).toHaveAttribute('href', `https://example.com/${run}`)
    await expect(original).toHaveAttribute('target', '_blank')
  })

  test('location pages show only that area', async ({ page }) => {
    await page.goto(`/en/news/bidar?q=${run}`)
    const main = page.locator('main')
    await expect(main.getByRole('link', { name: T('External Bidar story') })).toBeVisible()
    await expect(main.getByRole('link', { name: T('Published village story') })).toHaveCount(0)
  })

  test('an article missing in this language says so and offers the other language', async ({ page }) => {
    await page.goto(`/en/news/kn-${run}`)
    await expect(page.getByRole('heading', { name: 'Not available in English' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Read it in Kannada' })).toHaveAttribute('href', `/kn/news/kn-${run}`)
    await page.goto(`/kn/news/kn-${run}`)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`ಕನ್ನಡ ಮಾತ್ರ ${run}`)
  })

  test('the global language switcher keeps the same article address', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Switcher is checked on desktop')
    await page.goto(`/en/news/pub-${run}`)
    await expect(page.getByRole('link', { name: 'ಕನ್ನಡ' })).toHaveAttribute('href', `/kn/news/pub-${run}`)
  })

  test('/news/bidar is an area page, so no article may take that address', async () => {
    await expect(
      payload.create({ collection: 'news', locale: 'en', data: { title: 'Bidar', slug: 'bidar', status: 'published', category: 'village', coverageLocation: 'bidar', newsOrigin: 'admin' } as never }),
    ).rejects.toThrow()
  })
})
