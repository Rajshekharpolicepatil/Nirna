import { expect, test } from '@playwright/test'
import { getPayload, type Payload } from 'payload'

import config from '../../src/payload.config.js'
import { fillDevelopmentTexts } from '../helpers/developmentTexts.js'

/**
 * Phase 3, Stage 3.5 — Announcements, the emergency banner and the homepage strip in the browser
 * (desktop and mobile), on the LOCAL test server and database. Test records only, removed after.
 */
const base = process.env.E2E_BASE_URL || 'http://localhost:3100'
const run = `ae${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
let payload: Payload
const made = { users: [] as number[], announcements: [] as number[] }
const slugs = { live: '', expired: '', emergency: '' }
const hours = (n: number) => new Date(Date.now() + n * 3600_000).toISOString()

test.describe('Announcements and emergency alerts', () => {
  test.describe.configure({ mode: 'serial', timeout: 240_000 })

  test.beforeAll(async () => {
    payload = await getPayload({ config })
    await fillDevelopmentTexts(payload)
    const boss = await payload.create({
      collection: 'users',
      data: { email: `ae-boss-${run}@test.local`, password: 'Banni-mara-6604-Lc', name: 'Ann Boss', role: 'super-admin', accountStatus: 'active' } as never,
    })
    made.users.push(boss.id)
    const asBoss = { overrideAccess: true, user: { ...boss, collection: 'users' } as never }
    const add = async (title: string, data: Record<string, unknown>, publish = true) => {
      const a = await payload.create({ collection: 'announcements', locale: 'en', draft: true, data: { title, summary: `Summary of ${title}`, category: 'water', ...data } as never, ...asBoss })
      made.announcements.push(a.id)
      await payload.update({ collection: 'announcements', id: a.id, locale: 'kn', draft: true, data: { title: `ಕನ್ನಡ ${title}` } as never, ...asBoss })
      if (publish) await payload.update({ collection: 'announcements', id: a.id, locale: 'en', data: { _status: 'published' } as never, ...asBoss })
      return a.slug
    }
    slugs.live = await add(`Water cut ${run}`, { expiresAt: hours(48) })
    slugs.expired = await add(`Road closed ${run}`, { category: 'road', publishFrom: hours(-48), expiresAt: hours(-24) })
    slugs.emergency = await add(`Flood warning ${run}`, { category: 'emergency', expiresAt: hours(6) })
    await add(`Later notice ${run}`, { publishFrom: hours(24) })
    await add(`Draft notice ${run}`, {}, false)
  })

  test.afterAll(async () => {
    for (const id of made.announcements) await payload.delete({ collection: 'notifications', where: { dedupeKey: { like: `announcement:${id}:` } }, overrideAccess: true }).catch(() => undefined)
    for (const id of made.announcements) await payload.delete({ collection: 'announcements', id, overrideAccess: true }).catch(() => undefined)
    for (const id of made.users) await payload.delete({ collection: 'users', id, overrideAccess: true }).catch(() => undefined)
  })

  test('the list shows current announcements and the history; never drafts or scheduled ones', async ({ page }) => {
    await page.goto(`${base}/en/announcements`)
    await expect(page.getByRole('heading', { level: 1, name: 'Announcements' })).toBeVisible({ timeout: 60_000 })
    await expect(page.locator('section[aria-labelledby="live"]')).toContainText(`Water cut ${run}`)
    await expect(page.locator('section[aria-labelledby="archive"]')).toContainText(`Road closed ${run}`)
    await expect(page.locator('section[aria-labelledby="live"]')).not.toContainText(`Road closed ${run}`)
    await expect(page.getByText(`Later notice ${run}`)).toHaveCount(0)
    await expect(page.getByText(`Draft notice ${run}`)).toHaveCount(0)
    await page.getByLabel('Category').selectOption('road')
    await page.getByRole('button', { name: 'Show', exact: true }).click()
    await expect(page).toHaveURL(/category=road/)
    await expect(page.getByText(`Water cut ${run}`)).toHaveCount(0)
  })

  test('an expired announcement keeps its page, marked as expired', async ({ page }) => {
    await page.goto(`${base}/en/announcements/${slugs.expired}`)
    await expect(page.getByRole('heading', { level: 1, name: `Road closed ${run}` })).toBeVisible({ timeout: 60_000 })
    await expect(page.getByText('This announcement has expired')).toBeVisible()
  })

  test('the emergency banner shows on every page, with the issuer as a role', async ({ page }) => {
    for (const path of ['/en', '/en/places', '/en/gram-sabha']) {
      await page.goto(`${base}${path}`)
      const banner = page.getByRole('alert').filter({ hasText: `Flood warning ${run}` })
      await expect(banner, path).toBeVisible({ timeout: 60_000 })
      await expect(banner).toContainText('Issued by the Panchayat administrator')
      await expect(banner.getByRole('link', { name: 'Read more' })).toHaveAttribute('href', `/en/announcements/${slugs.emergency}`)
    }
  })

  test('the homepage strip lists the latest live announcements', async ({ page }) => {
    await page.goto(`${base}/en`)
    const strip = page.locator('section[aria-labelledby="home-announcements"]')
    await expect(strip).toContainText(`Water cut ${run}`, { timeout: 60_000 })
    await expect(strip).not.toContainText(`Road closed ${run}`)
    await expect(strip.getByRole('link', { name: /All announcements/ })).toHaveAttribute('href', '/en/announcements')
  })

  test('Kannada pages and banner', async ({ page }) => {
    await page.goto(`${base}/kn/announcements`)
    await expect(page.getByRole('heading', { level: 1, name: 'ಪ್ರಕಟಣೆಗಳು' })).toBeVisible({ timeout: 60_000 })
    await expect(page.locator('section[aria-labelledby="live"]')).toContainText(`ಕನ್ನಡ Water cut ${run}`)
    await expect(page.getByRole('alert').filter({ hasText: `ಕನ್ನಡ Flood warning ${run}` })).toContainText('ತುರ್ತು', { timeout: 60_000 })
  })

  test('on a phone the pages and the banner fit the screen', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'phone layout only')
    for (const path of ['/en/announcements', `/en/announcements/${slugs.live}`, '/en']) {
      await page.goto(`${base}${path}`)
      await expect(page.getByRole('alert').filter({ hasText: `Flood warning ${run}` })).toBeVisible({ timeout: 60_000 })
      const width = await page.evaluate(() => document.documentElement.scrollWidth)
      expect(width, path).toBeLessThanOrEqual((page.viewportSize()?.width ?? 0) + 1)
    }
  })
})
