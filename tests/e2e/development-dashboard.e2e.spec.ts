import { expect, test } from '@playwright/test'
import { getPayload, type Payload } from 'payload'

import config from '../../src/payload.config.js'
import { fillDevelopmentTexts } from '../helpers/developmentTexts.js'

/**
 * Phase 3, Stage 3.6 — the public development dashboard in the browser (desktop and mobile), on the
 * LOCAL test server and database. Figures are compared with counts of the public records.
 * Test records only, removed afterwards.
 */
const base = process.env.E2E_BASE_URL || 'http://localhost:3100'
const run = `dd${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
let payload: Payload
const made = { users: [] as number[], projects: [] as number[], updates: [] as number[], announcements: [] as number[] }
const PUBLIC = { overrideAccess: false as const, user: null }
const hours = (n: number) => new Date(Date.now() + n * 3600_000).toISOString()

test.describe('Development dashboard', () => {
  test.describe.configure({ mode: 'serial', timeout: 240_000 })

  test.beforeAll(async () => {
    payload = await getPayload({ config })
    await fillDevelopmentTexts(payload)
    const boss = await payload.create({
      collection: 'users',
      data: { email: `dd-boss-${run}@test.local`, password: 'Arali-kere-5518-Np', name: 'Dash Boss', role: 'super-admin', accountStatus: 'active' } as never,
    })
    made.users.push(boss.id)
    const asBoss = { overrideAccess: true, user: { ...boss, collection: 'users' } as never }
    for (const [status, published] of [['approved', true], ['in_progress', true], ['proposed', false]] as const) {
      const p = await payload.create({ collection: 'development-projects', locale: 'en', draft: !published, data: { title: `Dash ${status} ${run}`, category: 'water', status, ...(published && { _status: 'published' }) } as never, overrideAccess: true })
      made.projects.push(p.id)
      if (status === 'in_progress') {
        const u = await payload.create({ collection: 'project-updates', locale: 'en', data: { project: p.id, title: `Pipes laid ${run}`, progressPercent: 30, date: new Date().toISOString() } as never, overrideAccess: true })
        made.updates.push(u.id)
      }
    }
    const a = await payload.create({ collection: 'announcements', locale: 'en', draft: true, data: { title: `Dash notice ${run}`, category: 'general', expiresAt: hours(24) } as never, ...asBoss })
    made.announcements.push(a.id)
    await payload.update({ collection: 'announcements', id: a.id, locale: 'en', data: { _status: 'published' } as never, ...asBoss })
  })

  test.afterAll(async () => {
    for (const id of made.announcements) await payload.delete({ collection: 'notifications', where: { dedupeKey: { like: `announcement:${id}:` } }, overrideAccess: true }).catch(() => undefined)
    for (const id of made.announcements) await payload.delete({ collection: 'announcements', id, overrideAccess: true }).catch(() => undefined)
    for (const id of made.updates) await payload.delete({ collection: 'project-updates', id, overrideAccess: true }).catch(() => undefined)
    for (const id of made.projects) await payload.delete({ collection: 'development-projects', id, overrideAccess: true }).catch(() => undefined)
    for (const id of made.users) await payload.delete({ collection: 'users', id, overrideAccess: true }).catch(() => undefined)
  })

  test('figures equal the public records and link to them; drafts are not counted', async ({ page }, info) => {
    const published = (await payload.count({ collection: 'development-projects', ...PUBLIC })).totalDocs
    const approved = (await payload.count({ collection: 'development-projects', where: { status: { equals: 'approved' } }, ...PUBLIC })).totalDocs
    await page.goto(`${base}/en/development`)
    await expect(page.getByRole('heading', { level: 1, name: 'Village Development' })).toBeVisible({ timeout: 60_000 })
    const projects = page.locator('section[aria-labelledby="dash-projects"]')
    await expect(projects.locator('li a[href="/en/development/projects"]')).toContainText(String(published))
    await expect(projects.locator('li a[href="/en/development/projects?status=approved"]')).toContainText(String(approved))
    await expect(projects.locator('li a[href="/en/development/projects?status=approved"]')).toContainText('Approved')
    // With approved entries the figures link to the finance page; without any, the section says so
    // (never "₹0", which would read as "no funds").
    const approvedEntries = (await payload.count({ collection: 'fund-transactions', ...PUBLIC })).totalDocs
    const finance = page.locator('section[aria-labelledby="dash-finance"]')
    if (approvedEntries) await expect(finance.locator('li a[href="/en/development/finance"]').first()).toBeVisible()
    else await expect(finance).toContainText('does not mean the Panchayat has no funds')
    await expect(page.locator('section[aria-labelledby="dash-updates"]')).toContainText(`Pipes laid ${run}`)
    await expect(page.locator('section[aria-labelledby="dash-announcements"]')).toContainText(`Dash notice ${run}`)
    await expect(page.getByText(`Dash proposed ${run}`)).toHaveCount(0)
    await page.screenshot({ path: info.outputPath('dashboard.png'), fullPage: true })
  })

  test('a status figure leads to the matching list', async ({ page }) => {
    await page.goto(`${base}/en/development`)
    await page.locator('li a[href="/en/development/projects?status=in_progress"]').click()
    await expect(page).toHaveURL(/status=in_progress/, { timeout: 60_000 })
    await expect(page.getByText(`Dash in_progress ${run}`)).toBeVisible({ timeout: 60_000 })
  })

  test('Kannada page', async ({ page }) => {
    await page.goto(`${base}/kn/development`)
    await expect(page.getByRole('heading', { level: 1, name: 'ಗ್ರಾಮಾಭಿವೃದ್ಧಿ' })).toBeVisible({ timeout: 60_000 })
    await expect(page.locator('section[aria-labelledby="dash-projects"]')).toContainText('ಅಭಿವೃದ್ಧಿ ಕಾಮಗಾರಿಗಳು')
  })

  test('page speed: the server answers quickly once warm', async ({ page }) => {
    await page.goto(`${base}/en/development`)
    await page.goto(`${base}/en/development`)
    const ms = await page.evaluate(() => {
      const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming
      return nav.responseStart - nav.requestStart
    })
    // The development server renders on every request; a production build serves the cached page.
    expect(ms).toBeLessThan(3000)
  })

  test('on a phone the dashboard fits the screen', async ({ page, isMobile }, info) => {
    test.skip(!isMobile, 'phone layout only')
    await page.goto(`${base}/en/development`)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 60_000 })
    const width = await page.evaluate(() => document.documentElement.scrollWidth)
    expect(width).toBeLessThanOrEqual((page.viewportSize()?.width ?? 0) + 1)
    await page.screenshot({ path: info.outputPath('dashboard-phone.png'), fullPage: true })
  })
})
