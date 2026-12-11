import { expect, type Page, test } from '@playwright/test'
import { getPayload, type Payload } from 'payload'

import config from '../../src/payload.config.js'

/**
 * December 2026 batch (LOCAL test server and database):
 * - "Get Directions" on a place page when its location was entered as a Map Location;
 * - the Places overview list has its directions icons;
 * - the account form: Roles, Their records, Extra permissions, and the Final permissions summary;
 * - a staff member given "Website pages" sees Pages in the admin.
 */
const base = process.env.E2E_BASE_URL || 'http://localhost:3100'
const run = `b12${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
const PASSWORD = 'Coconut-lane-6612-Wp'
let payload: Payload
const made = { places: [] as number[], locations: [] as number[], users: [] as number[], presets: [] as number[] }

const octet = () => Math.floor(Math.random() * 250) + 1
test.use({ extraHTTPHeaders: { 'x-real-ip': `10.${octet()}.${octet()}.${octet()}` } })

async function signIn(page: Page, email: string) {
  await page.goto(`${base}/admin/login`)
  await page.fill('#field-email', email)
  await page.fill('#field-password', PASSWORD)
  await page.click('button[type="submit"]')
  await page.waitForURL(/\/admin(?!\/login)/, { timeout: 90_000 })
}

async function account(tag: string, data: Record<string, unknown>) {
  const u = await payload.create({
    collection: 'users',
    data: { email: `${run}-${tag}@test.local`, password: PASSWORD, name: 'Batch', lastName: tag, accountStatus: 'active', ...data } as never,
  })
  made.users.push(u.id)
  return `${run}-${tag}@test.local`
}

test.beforeAll(async () => {
  payload = await getPayload({ config })
})

test.afterAll(async () => {
  for (const id of made.locations) await payload.delete({ collection: 'map-locations', id }).catch(() => undefined)
  for (const id of made.places) await payload.delete({ collection: 'places', id }).catch(() => undefined)
  for (const id of made.users) {
    await payload.update({ collection: 'users', id, data: { accountStatus: 'deactivated' } as never }).catch(() => undefined)
    await payload.delete({ collection: 'users', id }).catch(() => undefined)
  }
  for (const id of made.presets) await payload.delete({ collection: 'permission-presets', id }).catch(() => undefined)
})

test.describe('Get Directions', () => {
  test.describe.configure({ timeout: 180_000 })

  test('a place whose location is a Map Location shows Get Directions to that spot', async ({ page }) => {
    // Test coordinates only (removed afterwards); the place itself has none.
    const slug = `dir-temple-${run}-${test.info().project.name}`
    const p = await payload.create({
      collection: 'places',
      locale: 'en',
      data: { name: `Directions Temple ${run}`, slug, category: 'temple', _status: 'published' } as never,
    })
    made.places.push(p.id)
    const loc = await payload.create({
      collection: 'map-locations',
      locale: 'en',
      data: { name: `Directions Temple ${run}`, category: 'temple', place: p.id, latitude: 17.6911, longitude: 77.3011, coordinatesVerified: true, _status: 'published' } as never,
    })
    made.locations.push(loc.id)
    await page.goto(`${base}/en/places/temples/${slug}`)
    const link = page.getByRole('link', { name: 'Get Directions' })
    await expect(link).toBeVisible({ timeout: 60_000 })
    await expect(link).toHaveAttribute('href', 'https://www.google.com/maps/dir/?api=1&destination=17.6911,77.3011')
    await expect(link).toHaveAttribute('target', '_blank')
  })

  test('the Places overview list has a directions icon for each place on the map', async ({ page }) => {
    await page.goto(`${base}/en/places`)
    const icons = page.locator('a[href^="https://www.google.com/maps/dir/"]')
    await expect(icons.first()).toBeAttached({ timeout: 60_000 })
    await expect(icons.first()).toHaveAttribute('aria-label', /^Get Directions: /)
  })
})

test.describe('Roles on the account form', () => {
  test.describe.configure({ mode: 'serial', timeout: 180_000 })
  test.skip(({ isMobile }) => isMobile, 'The admin is checked on desktop.')

  test('Roles, Their records, Extra permissions and the Final permissions summary', async ({ page }) => {
    const sa = await account('sa', { role: 'super-admin' })
    const set = await payload.create({
      collection: 'permission-presets',
      data: { name: `Batch set ${run}`, role: 'staff', permissions: [{ module: 'pages', view: true, create: true, edit: true, viewScope: 'all', modifyScope: 'all' }] } as never,
    })
    made.presets.push(set.id)
    const staffEmail = await account('staff', {
      role: 'staff',
      permissionSets: [set.id],
      permissions: [{ module: 'village-profile', view: true, edit: true, viewScope: 'all', modifyScope: 'all' }],
    })
    const staffId = made.users[made.users.length - 1]

    await signIn(page, sa)
    await page.goto(`${base}/admin/collections/users/${staffId}`)
    await expect(page.locator('#field-permissionSets')).toBeVisible({ timeout: 60_000 })
    await expect(page.locator('label[for="field-permissionSets"]')).toContainText('Roles')
    await expect(page.locator('label[for="field-workRecords"]')).toContainText('Their records')
    await expect(page.getByText('Extra permissions (this person only)').first()).toBeVisible()
    const summary = page.locator('#field-permissionSummary')
    await expect(summary).toHaveValue(/Website pages: View, Create, Edit — All records \(from Role: Batch set/)
    await expect(summary).toHaveValue(/Village profile: View, Edit — All records \(from This person\)/)
    // The old "Apply permission preset" menu item is gone.
    await page.locator('.doc-controls__popup button, button[aria-label="More options"]').first().click().catch(() => undefined)
    await expect(page.getByText('Apply permission preset')).toHaveCount(0)

    // The staff member sees Website pages and the Village profile in the admin.
    await page.context().clearCookies()
    await signIn(page, staffEmail)
    const nav = page.locator('nav')
    await expect(nav.locator('a[href="/admin/collections/pages"]')).toBeAttached({ timeout: 60_000 })
    await expect(nav.locator('a[href="/admin/globals/village-profile"]')).toBeAttached()
  })
})
