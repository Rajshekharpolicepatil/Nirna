import { type BrowserContext, expect, test } from '@playwright/test'
import { getPayload, type Payload } from 'payload'

import config from '../../src/payload.config.js'
import { applyPublicFixes } from '../../src/seed/updates/publicFixes.js'
import { fillDevelopmentTexts } from '../helpers/developmentTexts.js'

/**
 * Public-page fixes (December 2026) in the browser, desktop and mobile, on the LOCAL test server
 * and database: Services leads to the real resident pages, the homepage no longer says "coming
 * soon", the footer's Complaints link reaches Services, Kannada News offers the English news
 * openly, and the development dashboard says "nothing published yet" instead of zeros.
 */
const base = process.env.E2E_BASE_URL || 'http://localhost:3100'
const run = `pf${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
const PASSWORD = 'Neem-court-5530-Hq'
let payload: Payload
const residents: number[] = []

async function signIn(context: BrowserContext, email: string) {
  const res = await context.request.post(`${base}/api/residents/login`, { data: { email, password: PASSWORD } })
  expect(res.status()).toBe(200)
}

test.describe('Public-page fixes', () => {
  test.describe.configure({ mode: 'serial', timeout: 240_000 })

  test.beforeAll(async () => {
    payload = await getPayload({ config })
    await fillDevelopmentTexts(payload)
    // The content update is safe to repeat: it changes only fields still holding the old text.
    await applyPublicFixes(payload, () => undefined)
  })

  test.afterAll(async () => {
    for (const id of residents) await payload.delete({ collection: 'residents', id }).catch(() => undefined)
  })

  test('Services lists the resident services and leads to their real pages', async ({ page }) => {
    await page.goto(`${base}/en/services`)
    await expect(page.getByRole('heading', { level: 1, name: 'Resident services' })).toBeVisible({ timeout: 60_000 })
    const links = {
      Complaints: '/en/resident/complaints',
      'Panchayat feedback': '/en/resident/feedback',
      'Project suggestions': '/en/resident/project-suggestions',
      Notices: '/en/resident/notifications',
      'My submissions': '/en/resident/submissions',
    }
    const main = page.locator('main')
    for (const [name, href] of Object.entries(links)) {
      await expect(main.getByRole('link', { name: new RegExp(`^${name}`) })).toHaveAttribute('href', href)
    }
    // Signed out: a clear way to register or sign in, and a service asks for sign-in first.
    await expect(main.getByRole('link', { name: 'Create free account' })).toBeVisible()
    await main.getByRole('link', { name: /^Complaints/ }).click()
    await expect(page).toHaveURL(/\/en\/login/, { timeout: 60_000 })
  })

  test('a signed-in resident goes from Services straight to the complaint form (no sign-in loop)', async ({ page, context }, info) => {
    const email = `pf-${info.project.name}-${run}@test.local`
    const r = await payload.create({
      collection: 'residents',
      data: { email, password: PASSWORD, name: 'Services Resident', accountStatus: 'active', _verified: true, preferredLanguage: 'en' } as never,
      disableVerificationEmail: true,
    })
    residents.push(r.id)
    await signIn(context, email)
    await page.goto(`${base}/en/services`)
    const main = page.locator('main')
    // Signed in: "Open my account" instead of Create account / Sign in.
    await expect(main.getByRole('link', { name: 'Open my account' })).toBeVisible({ timeout: 60_000 })
    await main.getByRole('link', { name: /^Complaints/ }).click()
    await expect(page).toHaveURL(/\/en\/resident\/complaints$/, { timeout: 60_000 })
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    for (const path of ['/en/resident/feedback', '/en/resident/project-suggestions', '/en/resident/notifications', '/en/resident/submissions']) {
      const res = await page.goto(`${base}${path}`)
      expect(res?.status(), path).toBe(200)
      await expect(page, path).toHaveURL(new RegExp(`${path}$`))
    }
  })

  test('Kannada Services page and the menu link', async ({ page }) => {
    await page.goto(`${base}/kn/services`)
    await expect(page.getByRole('heading', { level: 1, name: 'ನಿವಾಸಿ ಸೇವೆಗಳು' })).toBeVisible({ timeout: 60_000 })
    await expect(page.locator('a[href="/kn/resident/complaints"]')).toBeVisible()
  })

  test('the footer Complaints address leads to Services', async ({ page }) => {
    await page.goto(`${base}/en/complaints`)
    await expect(page).toHaveURL(/\/en\/services$/, { timeout: 60_000 })
  })

  test('the homepage no longer says the services are coming soon, and its cards are links', async ({ page }) => {
    await page.goto(`${base}/en`)
    const section = page.locator('section', { has: page.getByRole('heading', { name: 'Join the village portal' }) })
    await expect(section).toContainText('submit complaints', { timeout: 60_000 })
    await expect(section).not.toContainText('Coming soon')
    await expect(section.locator('a[href="/en/resident/complaints"]')).toBeVisible()
  })

  test('a service card can be reached and seen with the keyboard', async ({ page }) => {
    await page.goto(`${base}/en/services`)
    const card = page.locator('a[href="/en/resident/feedback"]').last()
    await card.focus()
    await expect(card).toBeFocused()
    const outline = await card.evaluate((el) => getComputedStyle(el).outlineStyle)
    expect(outline).not.toBe('none')
  })

  test('Kannada News offers the English news openly when there is none in Kannada', async ({ page }) => {
    const pub = { overrideAccess: false as const, user: null }
    const kn = (await payload.count({ collection: 'news', locale: 'kn', where: { title: { exists: true } }, ...pub })).totalDocs
    const en = (await payload.count({ collection: 'news', locale: 'en', where: { title: { exists: true } }, ...pub })).totalDocs
    test.skip(kn > 0 || en === 0, 'needs English news and no Kannada news in the local data')
    await page.goto(`${base}/kn/news`)
    const link = page.getByRole('link', { name: 'ಇಂಗ್ಲಿಷ್ ಸುದ್ದಿ ಓದಿ' })
    await expect(link).toHaveAttribute('href', '/en/news', { timeout: 60_000 })
  })

  test('the development dashboard says nothing is published yet instead of showing zeros', async ({ page }) => {
    const pub = { overrideAccess: false as const, user: null }
    const projects = (await payload.count({ collection: 'development-projects', ...pub })).totalDocs
    const finance = (await payload.count({ collection: 'fund-transactions', ...pub })).totalDocs
    test.skip(projects > 0 || finance > 0, 'needs a database without published projects or approved entries')
    await page.goto(`${base}/en/development`)
    await expect(page.getByText('No development projects have been published on this portal yet.')).toBeVisible({ timeout: 60_000 })
    await expect(page.getByText(/does not mean the Panchayat has no funds/)).toBeVisible()
    await expect(page.locator('section[aria-labelledby="dash-finance"]')).not.toContainText('₹0')
  })

  test('the Temples page uses inclusive wording and keeps its address', async ({ page }) => {
    await page.goto(`${base}/en/places/temples`)
    await expect(page.getByRole('heading', { level: 1, name: 'Temples and Religious Places' })).toBeVisible({ timeout: 60_000 })
    await expect(page.getByRole('heading', { name: 'Explore Religious Places' })).toBeVisible()
  })

  test('on a phone the changed pages fit the screen', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'phone layout only')
    for (const path of ['/en/services', '/kn/services', '/en', '/en/development', '/kn/news']) {
      await page.goto(`${base}${path}`)
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible({ timeout: 60_000 })
      const width = await page.evaluate(() => document.documentElement.scrollWidth)
      expect(width, path).toBeLessThanOrEqual((page.viewportSize()?.width ?? 0) + 1)
    }
  })
})
