import { expect, type Page, test } from '@playwright/test'
import { getPayload, type Payload } from 'payload'

import config from '../../src/payload.config.js'

/**
 * How visitors find sign-in, and the Resident Dashboard frame: the header's "Sign in" / "My account"
 * button (with the unread count), the home page's Resident services section, the phone menu's
 * buttons, the account menu and "Mark all as read". A test resident is created and removed.
 */
const base = process.env.E2E_BASE_URL || 'http://localhost:3100'
const run = `ra${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
const resident = { email: `ra-${run}@test.local`, password: `Green fields ${run}` }
let payload: Payload
let residentId: number

// A made-up network address per run, so sign-in limits from earlier runs never interfere.
const octet = () => Math.floor(Math.random() * 250) + 1
test.use({ extraHTTPHeaders: { 'x-real-ip': `10.${octet()}.${octet()}.${octet()}` } })

const header = (page: Page) => page.locator('header')
const unreadLeft = async () =>
  (
    await payload.count({
      collection: 'notifications',
      where: { and: [{ recipientResident: { equals: residentId } }, { readAt: { exists: false } }] },
    })
  ).totalDocs

test.describe('Resident sign-in button and account area', () => {
  test.describe.configure({ mode: 'serial', timeout: 120_000 })

  test.beforeAll(async () => {
    payload = await getPayload({ config })
    const r = await payload.create({
      collection: 'residents',
      data: { ...resident, name: 'Account Area', accountStatus: 'active', _verified: true, preferredLanguage: 'en' } as never,
      disableVerificationEmail: true,
    })
    residentId = r.id
    for (const title of ['First test notice', 'Second test notice']) {
      await payload.create({
        collection: 'notifications',
        data: { title, category: 'announcement', language: 'en', recipientResident: r.id } as never,
      })
    }
  })

  test.afterAll(async () => {
    await payload.delete({ collection: 'notifications', where: { recipientResident: { equals: residentId } } }).catch(() => undefined)
    await payload.delete({ collection: 'residents', id: residentId }).catch(() => undefined)
  })

  test('a visitor sees "Sign in" in the header and the Resident services section on the home page', async ({ page, isMobile }) => {
    await page.goto(`${base}/en`)
    const signIn = header(page).getByRole('link', { name: 'Sign in' }).first()
    await expect(signIn).toBeVisible()
    await expect(signIn).toHaveAttribute('href', '/en/login')

    const section = page.locator('section', { has: page.getByRole('heading', { name: 'Join the village portal' }) })
    await expect(section.getByRole('link', { name: 'Create free account' })).toHaveAttribute('href', '/en/register')
    await expect(section.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/en/login')
    // December 2026: the services are open — no "Coming soon", and the cards link to them.
    await expect(section).not.toContainText('Coming soon')
    await expect(section.locator('a[href="/en/resident/complaints"]')).toBeVisible()

    if (isMobile) {
      // The phone menu ends with both buttons.
      await header(page).getByRole('button', { name: 'Open menu' }).click()
      await expect(header(page).getByRole('link', { name: 'Create account' })).toBeVisible()
      await expect(header(page).getByRole('link', { name: 'Sign in' }).nth(1)).toBeVisible()
    }
  })

  test('signed in: "My account" with the unread count, the account menu, and Mark all as read', async ({ page, context }) => {
    const res = await context.request.post(`${base}/api/residents/login`, { data: resident })
    expect(res.status()).toBe(200)

    await page.goto(`${base}/en`)
    const account = header(page).getByRole('link', { name: /My account/ }).first()
    await expect(account).toHaveAccessibleName('My account, 2 unread notices')
    await expect(account).toHaveAttribute('href', '/en/resident/dashboard')
    // The home page section offers the account instead of Create account / Sign in.
    await expect(page.getByRole('link', { name: 'Open my account' })).toHaveAttribute('href', '/en/resident/dashboard')

    await page.goto(`${base}/en/resident/dashboard`)
    const menu = page.getByRole('navigation', { name: 'Account menu' })
    await expect(menu.getByRole('link', { name: /Overview/ })).toHaveAttribute('aria-current', 'page')
    await expect(menu.getByRole('link', { name: /Notifications/ })).toHaveAttribute('href', '/en/resident/notifications')
    await expect(menu.getByRole('link', { name: /Account settings/ })).toHaveAttribute('href', '/en/resident/profile')
    await expect(page.getByRole('heading', { level: 1, name: 'My account' })).toBeVisible()
    await expect(page.getByText('Add your mobile number and ward')).toBeVisible()
    await expect(page.getByText('Second test notice')).toBeVisible()

    await page.getByRole('button', { name: 'Mark all as read' }).click()
    await expect(page.getByRole('button', { name: 'Mark all as read' })).toHaveCount(0)
    // The header follows at once, without reloading the page.
    await expect(account).toHaveAccessibleName('My account')
    expect(await unreadLeft()).toBe(0)

    // The other account pages share the same frame. (The test server compiles a page on its first
    // visit, which can take longer than the usual 5 seconds.)
    await menu.getByRole('link', { name: /Account settings/ }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Account settings' })).toBeVisible({ timeout: 60_000 })
    await expect(page.getByRole('heading', { name: 'Delete my account' })).toBeVisible()
  })

  test('signing out switches the header back to "Sign in" and forgets the hint', async ({ page, context }) => {
    expect((await context.request.post(`${base}/api/residents/login`, { data: resident })).status()).toBe(200)
    await page.goto(`${base}/en/resident/dashboard`)
    // One click: the button is disabled while signing out (a second click never sends it again),
    // and the first visit to the sign-in page may take a while on the test server.
    await page.getByRole('button', { name: 'Sign out' }).click()
    await expect(page).toHaveURL(/\/en\/login/, { timeout: 60_000 })
    await expect(header(page).getByRole('link', { name: 'Sign in' }).first()).toBeVisible()
    expect((await context.cookies(base)).map((c) => c.name)).not.toContain('nirna-resident')
  })

  test('a leftover hint without a valid sign-in is removed; the header says "Sign in"', async ({ page, context }) => {
    await context.addCookies([{ name: 'nirna-resident', value: '1', url: base, sameSite: 'Lax' }])
    await page.goto(`${base}/en`)
    await expect(header(page).getByRole('link', { name: 'Sign in' }).first()).toBeVisible()
    await expect.poll(async () => (await context.cookies(base)).some((c) => c.name === 'nirna-resident')).toBe(false)
  })

  test('the account summary says nothing without a sign-in and is never cached', async ({ request }) => {
    const res = await request.get(`${base}/api/residents/account-summary`)
    expect(await res.json()).toEqual({ signedIn: false })
    expect(res.headers()['cache-control']).toMatch(/no-store/)
  })
})
