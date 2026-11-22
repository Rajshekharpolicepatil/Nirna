import { expect, type Locator, type Page, test } from '@playwright/test'
import { getPayload, type Payload } from 'payload'

import { MAP_CATEGORY_ICONS } from '../../src/components/map/config.js'
import config from '../../src/payload.config.js'

/**
 * Password show/hide buttons (website and admin) and place names beside map markers, with the
 * Temple / Church / Masjid icons — in the browser, desktop and mobile, on the LOCAL test server
 * and database. Test places are created here with test coordinates and removed afterwards.
 */
const base = process.env.E2E_BASE_URL || 'http://localhost:3100'
const run = `mp${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
const PASSWORD = 'Jackfruit-hill-5530-Rn'
let payload: Payload
const made = { residents: [] as number[], users: [] as number[], places: [] as number[] }

const octet = () => Math.floor(Math.random() * 250) + 1
test.use({ extraHTTPHeaders: { 'x-real-ip': `10.${octet()}.${octet()}.${octet()}` } })

/** Hidden by default; the button shows it, then hides it again (mouse and keyboard). */
async function checkToggle(page: Page, box: Locator, show: string, hide: string) {
  await expect(box).toHaveAttribute('type', 'password')
  await box.fill('Secret-value-123')
  const button = page.getByRole('button', { name: show }).first()
  // A click before the page's JavaScript has started does nothing: retry until it responds.
  await expect(async () => {
    if ((await box.getAttribute('type')) === 'password') await button.click()
    await expect(box).toHaveAttribute('type', 'text', { timeout: 1000 })
  }).toPass({ timeout: 30_000 })
  const hideButton = page.getByRole('button', { name: hide }).first()
  await expect(hideButton).toHaveAttribute('aria-pressed', 'true')
  await expect(box).toHaveValue('Secret-value-123')
  // Keyboard: focus the button and press Space.
  await hideButton.focus()
  await page.keyboard.press(' ')
  await expect(box).toHaveAttribute('type', 'password')
  await expect(page.getByRole('button', { name: show }).first()).toHaveAttribute('aria-pressed', 'false')
  await expect(box).toHaveValue('Secret-value-123')
}

test.describe('Password show / hide', () => {
  test.describe.configure({ mode: 'serial', timeout: 180_000 })

  test.beforeAll(async () => {
    payload = await getPayload({ config })
    // The button's words come from Account Texts; fill them when empty (as `pnpm seed` does).
    for (const [locale, show, hide] of [
      ['en', 'Show password', 'Hide password'],
      ['kn', 'ಪಾಸ್‌ವರ್ಡ್ ತೋರಿಸಿ', 'ಪಾಸ್‌ವರ್ಡ್ ಮರೆಮಾಡಿ'],
    ] as const) {
      const t = await payload.findGlobal({ slug: 'account-texts', locale, fallbackLocale: false, depth: 0 })
      if (!t.login?.showPassword || !t.login?.hidePassword) {
        await payload.updateGlobal({ slug: 'account-texts', locale, data: { login: { ...t.login, showPassword: show, hidePassword: hide } } as never })
      }
    }
  })

  test.afterAll(async () => {
    for (const id of made.residents) await payload.delete({ collection: 'residents', id }).catch(() => undefined)
    for (const id of made.users) await payload.delete({ collection: 'users', id }).catch(() => undefined)
  })

  test('sign in, register and reset: hidden by default, eye shows and hides', async ({ page }) => {
    await page.goto(`${base}/en/login`)
    await checkToggle(page, page.getByLabel('Password', { exact: true }), 'Show password', 'Hide password')

    await page.goto(`${base}/en/register`)
    const boxes = page.locator('input[name="password"], input[name="confirmPassword"]')
    await expect(boxes).toHaveCount(2)
    // One button per box.
    await expect(page.getByRole('button', { name: 'Show password' })).toHaveCount(2)
    await checkToggle(page, boxes.first(), 'Show password', 'Hide password')

    await page.goto(`${base}/en/reset-password?token=not-a-real-token`)
    const resetBoxes = page.locator('input[name="password"]')
    if (await resetBoxes.count()) await checkToggle(page, resetBoxes.first(), 'Show password', 'Hide password')
  })

  test('change password (signed in), and the Kannada words', async ({ page, context }) => {
    const email = `mp-res-${test.info().project.name}-${run}@test.local`
    const r = await payload.create({
      collection: 'residents',
      data: { email, password: PASSWORD, name: 'Password Tester', accountStatus: 'active', _verified: true, preferredLanguage: 'en' } as never,
      disableVerificationEmail: true,
    })
    made.residents.push(r.id)
    expect((await context.request.post(`${base}/api/residents/login`, { data: { email, password: PASSWORD } })).status()).toBe(200)
    await page.goto(`${base}/en/resident/profile`)
    const current = page.getByLabel('Current password', { exact: true }).first()
    await expect(current).toBeVisible({ timeout: 60_000 })
    // Every password box on the page has its own button.
    const boxes = await page.locator('input[type="password"]').count()
    expect(boxes).toBeGreaterThanOrEqual(3)
    await expect(page.getByRole('button', { name: 'Show password' })).toHaveCount(boxes)
    await checkToggle(page, current, 'Show password', 'Hide password')

    // Signed out (a signed-in resident is sent from the sign-in page to their dashboard).
    await context.clearCookies()
    await page.goto(`${base}/kn/login`)
    await checkToggle(page, page.locator('input[name="password"]'), 'ಪಾಸ್‌ವರ್ಡ್ ತೋರಿಸಿ', 'ಪಾಸ್‌ವರ್ಡ್ ಮರೆಮಾಡಿ')
  })

  test('admin: sign-in and "Add user" password boxes have the same button', async ({ page, context, isMobile }) => {
    test.skip(isMobile, 'The admin is checked on desktop (admin.e2e runs on desktop only).')
    await page.goto(`${base}/admin/login`)
    await checkToggle(page, page.locator('input[type="password"], input[data-nirna-reveal]').first(), 'Show password', 'Hide password')

    const u = await payload.create({
      collection: 'users',
      data: { email: `mp-sa-${run}@test.local`, password: PASSWORD, name: 'Password Admin', role: 'super-admin', accountStatus: 'active' } as never,
    })
    made.users.push(u.id)
    await payload.update({ collection: 'users', id: u.id, data: { accountStatus: 'active' } as never })
    expect((await context.request.post(`${base}/api/users/login`, { data: { email: `mp-sa-${run}@test.local`, password: PASSWORD } })).status()).toBe(200)
    await page.goto(`${base}/admin/collections/users/create`)
    const box = page.locator('input[name="password"]')
    await expect(box).toBeVisible({ timeout: 60_000 })
    await checkToggle(page, box, 'Show password', 'Hide password')
    // "Confirm password" gets its own button too.
    await expect(page.locator('input[name="confirm-password"] + button.nirna-reveal')).toHaveCount(1)
  })
})

test.describe('Map: names beside markers, Temple / Church / Masjid icons', () => {
  test.describe.configure({ mode: 'serial', timeout: 180_000 })
  // Test coordinates only (removed afterwards): two places on the same spot, one apart.
  const spot = { latitude: 17.7001, longitude: 77.3001 }
  const names = { temple: `Test Temple ${run}`, church: `Test Church ${run}`, masjid: `Test Masjid ${run}` }

  test.beforeAll(async () => {
    payload = await getPayload({ config })
    const add = async (category: keyof typeof names, coords: { latitude: number; longitude: number }) => {
      const doc = await payload.create({
        collection: 'places',
        locale: 'en',
        data: { name: names[category], slug: `${category}-${run}`, category, ...coords, coordinatesVerified: true, _status: 'published' } as never,
      })
      made.places.push(doc.id)
    }
    await add('temple', spot)
    await add('church', spot) // exactly on top of the temple: one of the two names must give way
    await add('masjid', { latitude: 17.7101, longitude: 77.3301 })
  })

  test.afterAll(async () => {
    for (const id of made.places) await payload.delete({ collection: 'places', id }).catch(() => undefined)
  })

  test('each marker shows its name and its own icon; overlapping names give way; clicking a name opens the place', async ({ page, isMobile }) => {
    await page.goto(`${base}/en/map`)
    const labels = page.locator('.nirna-map-label')
    await expect(page.locator('.leaflet-container')).toBeVisible({ timeout: 60_000 })
    for (const name of Object.values(names)) await expect(labels.filter({ hasText: name })).toHaveCount(1, { timeout: 30_000 })

    // Each category's own icon is drawn in its marker.
    for (const category of ['church', 'masjid'] as const) {
      const marker = page.locator('.leaflet-marker-icon', { has: page.locator('.nirna-map-label', { hasText: names[category] }) })
      await expect(marker.locator('path')).toHaveAttribute('d', MAP_CATEGORY_ICONS[category])
    }
    // …and its own colour: temple orange, church deep maroon, masjid dark green.
    for (const [category, colour] of [['temple', '#e08a1e'], ['church', '#7a1f3d'], ['masjid', '#14532d']] as const) {
      const pin = page.locator('.leaflet-marker-icon', { has: page.locator('.nirna-map-label', { hasText: names[category] }) }).locator('.nirna-pin')
      await expect(pin).toHaveAttribute('style', new RegExp(`--pin:\\s*${colour}`, 'i'))
    }

    // The masjid stands alone: its name is shown. Temple and church share a spot: one name shows.
    await expect(labels.filter({ hasText: names.masjid })).toBeVisible()
    const sameSpot = [labels.filter({ hasText: names.temple }), labels.filter({ hasText: names.church })]
    const visible = await Promise.all(sameSpot.map((l) => l.isVisible()))
    expect(visible.filter(Boolean)).toHaveLength(1)

    // Never by colour alone: each marker's spoken name and hover text include its kind…
    for (const [category, kind] of [['temple', 'Temple'], ['church', 'Church'], ['masjid', 'Masjid']] as const) {
      const marker = page.locator('.leaflet-marker-icon', { has: page.locator('.nirna-map-label', { hasText: names[category] }) })
      await expect(marker).toHaveAttribute('title', `${names[category]} — ${kind}`)
    }
    // …the list names each one's kind beside its icon…
    for (const kind of ['Temple', 'Church', 'Masjid']) {
      await expect(page.locator('main li').filter({ hasText: `Test ${kind} ${run}` }).getByText(kind, { exact: true })).toBeVisible()
    }
    // …and so does the legend (shown on wider screens).
    if (!isMobile) {
      const legend = page.locator('ul', { hasText: 'Education' }).filter({ has: page.getByText('Masjid', { exact: true }) }).first()
      for (const kind of ['Temple', 'Church', 'Masjid']) await expect(legend.getByText(kind, { exact: true })).toBeVisible()
    }

    // Clicking a name opens that place's details, as clicking the marker always did — with its kind.
    await labels.filter({ hasText: names.masjid }).click()
    await expect(page.locator('.leaflet-popup')).toContainText(names.masjid)
    await expect(page.locator('.leaflet-popup')).toContainText('Masjid')

    // Names stay readable: inside the viewport, not wider than the phone screen.
    const box = await labels.filter({ hasText: names.masjid }).boundingBox()
    const width = page.viewportSize()?.width ?? 0
    expect(box?.width ?? 0).toBeLessThan(width / 2)
    const scroll = await page.evaluate(() => document.documentElement.scrollWidth)
    expect(scroll).toBeLessThanOrEqual(width + 1)
  })
})
