import { expect, type Page, test } from '@playwright/test'
import { getPayload, type Payload } from 'payload'

import config from '../../src/payload.config.js'

/**
 * The public account forms (register, sign in, forgot password): a clear message under each wrong
 * field, in the page's language; the forgot-password page answers the same for every address. Test
 * accounts are created here and removed afterwards (local test database).
 */
const base = process.env.E2E_BASE_URL || 'http://localhost:3100'
const run = `af${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
const member = { email: `af-member-${run}@test.local`, password: `Green fields ${run}` }
let payload: Payload
const residentEmails = [member.email, `af-new-${run}@test.local`]

// A made-up network address per run: the per-network limits (password resets, registrations,
// failed sign-ins) count per address, so earlier runs never use up this run's allowance.
const octet = () => Math.floor(Math.random() * 250) + 1
test.use({ extraHTTPHeaders: { 'x-real-ip': `10.${octet()}.${octet()}.${octet()}` } })

const errorOf = (page: Page, field: string) => page.locator(`#${field}-error`)
/** The form's own message line (Next.js also has an empty page-change announcer with role "alert"). */
const alertOf = (page: Page) => page.locator('main [role="alert"]')
const statusOf = (page: Page) => page.locator('main [role="status"]')

test.describe('Account forms: validation and messages', () => {
  test.describe.configure({ mode: 'serial', timeout: 120_000 })

  test.beforeAll(async () => {
    payload = await getPayload({ config })
    await payload.create({
      collection: 'residents',
      data: { ...member, name: 'Form Member', accountStatus: 'active', _verified: true } as never,
      disableVerificationEmail: true,
    })
  })

  test.afterAll(async () => {
    await payload.delete({ collection: 'residents', where: { email: { in: residentEmails } } }).catch(() => undefined)
  })

  test('register: each wrong field says what is wrong (English)', async ({ page }) => {
    await page.goto(`${base}/en/register`)
    await page.getByRole('button', { name: 'Create account' }).click()
    await expect(alertOf(page)).toContainText('Please correct the fields marked below.')
    // First name, last name and mobile number are required; the ward is optional.
    for (const field of ['name', 'lastName', 'email', 'mobile', 'password', 'confirmPassword']) {
      await expect(errorOf(page, field), field).toHaveText('Please fill in this field.')
    }
    await expect(errorOf(page, 'ward')).toHaveCount(0)
    await expect(page.locator('[name="name"]')).toBeFocused()

    await page.locator('[name="name"]').fill('12345')
    await page.locator('[name="lastName"]').fill('9')
    await page.locator('[name="email"]').fill('gmail.com')
    await page.locator('[name="mobile"]').fill('0000000000')
    await page.locator('[name="password"]').fill('12345678')
    await page.locator('[name="confirmPassword"]').fill('12345679')
    await expect(errorOf(page, 'name')).toContainText('Enter your name in letters')
    await expect(errorOf(page, 'lastName')).toContainText('Enter your name in letters')
    await expect(errorOf(page, 'email')).toContainText('Enter a valid email address')
    await expect(errorOf(page, 'mobile')).toContainText('10-digit mobile number')
    await expect(errorOf(page, 'password')).toContainText('too easy to guess')
    await expect(errorOf(page, 'confirmPassword')).toHaveText('The two passwords do not match.')

    // Fixed fields lose their message at once.
    await page.locator('[name="name"]').fill('Lakshmi')
    await expect(errorOf(page, 'name')).toHaveCount(0)
    await expect(page.locator('[name="name"]')).not.toHaveAttribute('aria-invalid', 'true')
  })

  test('register: messages in Kannada on the Kannada page', async ({ page }) => {
    await page.goto(`${base}/kn/register`)
    await page.locator('main form button[type="submit"]').click()
    await expect(errorOf(page, 'email')).toHaveText('ದಯವಿಟ್ಟು ಈ ಮಾಹಿತಿಯನ್ನು ತುಂಬಿ.')
    await page.locator('[name="email"]').fill('abc')
    await expect(errorOf(page, 'email')).toContainText('ಸರಿಯಾದ ಇಮೇಲ್ ವಿಳಾಸ')
  })

  test('register: a too-quick (autofilled) form is asked to be sent again, then the account is created', async ({ page }) => {
    await page.goto(`${base}/en/register`)
    await expect(page.getByLabel('First name')).toBeVisible()
    await expect(page.getByLabel('Last name')).toBeVisible()
    await page.locator('[name="name"]').fill('New')
    await page.locator('[name="lastName"]').fill('Resident')
    await page.locator('[name="email"]').fill(`AF-New-${run}@Test.Local`)
    await page.locator('[name="mobile"]').fill('98450 12345')
    await page.locator('[name="password"]').fill('Green fields 2026')
    await page.locator('[name="confirmPassword"]').fill('Green fields 2026')
    const send = page.getByRole('button', { name: 'Create account' })
    await send.click()
    // The form opened moments ago: probably autofill — asked to press again, nothing stored yet.
    await expect(alertOf(page)).toHaveText('Please check your details and press the button again.')
    await page.waitForTimeout(3_200)
    await send.click()
    await expect(statusOf(page)).toContainText('Please check your email')
    const saved = await payload.find({ collection: 'residents', where: { email: { equals: `af-new-${run}@test.local` } } })
    expect(saved.docs[0]).toMatchObject({ name: 'New', lastName: 'Resident', mobile: '+919845012345', accountStatus: 'pending-verification' })
  })

  test('forgot password: shows the address typed, the same for every address, with the next steps', async ({ page }) => {
    await page.goto(`${base}/en/forgot-password`)
    await page.locator('[name="email"]').fill('gmail.com')
    await page.getByRole('button', { name: 'Send link' }).click()
    await expect(errorOf(page, 'email')).toContainText('Enter a valid email address')

    for (const email of [`nobody-${run}@test.local`, member.email]) {
      await page.goto(`${base}/en/forgot-password`)
      await page.locator('[name="email"]').fill(email)
      await page.getByRole('button', { name: 'Send link' }).click()
      const status = statusOf(page)
      await expect(status).toContainText(`An email is on its way to ${email}.`)
      await expect(status).toContainText('if not, it tells you so')
    }
    await expect(page.getByRole('link', { name: 'Use a different email address' })).toHaveAttribute('href', '/en/forgot-password')
    await expect(page.getByRole('link', { name: 'Create an account' })).toHaveAttribute('href', '/en/register')
  })

  test('sign in: email format checked first; a wrong password gets the usual message', async ({ page }) => {
    await page.goto(`${base}/en/login`)
    await page.locator('[name="email"]').fill('not-an-email')
    await page.locator('main form button[type="submit"]').click()
    await expect(errorOf(page, 'email')).toContainText('Enter a valid email address')
    await expect(errorOf(page, 'password')).toHaveText('Please fill in this field.')

    await page.locator('[name="email"]').fill(member.email)
    await page.locator('[name="password"]').fill('not the password')
    await page.locator('main form button[type="submit"]').click()
    await expect(alertOf(page)).toHaveText('The email address or password is not correct.')
  })
})
