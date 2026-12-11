import { expect, type Page, test } from '@playwright/test'
import { getPayload, type Payload } from 'payload'

import config from '../../src/payload.config.js'

/**
 * Admin (LOCAL test server and database): the account form's Name and Last Name, and the
 * JioAICloud link in the side navigation for every administrative user.
 */
const base = process.env.E2E_BASE_URL || 'http://localhost:3100'
const run = `ufe${Date.now().toString(36)}`
const PASSWORD = 'Guava-terrace-91!Lm'
let payload: Payload
const emails: string[] = []

const octet = () => Math.floor(Math.random() * 250) + 1
test.use({ extraHTTPHeaders: { 'x-real-ip': `10.${octet()}.${octet()}.${octet()}` } })

async function account(tag: string, data: Record<string, unknown>) {
  const email = `${run}-${tag}-${test.info().project.name}@test.local`
  emails.push(email)
  const u = await payload.create({ collection: 'users', data: { email, password: PASSWORD, accountStatus: 'active', ...data } as never })
  await payload.update({ collection: 'users', id: u.id, data: { password: PASSWORD, accountStatus: 'active' } as never })
  return email
}

async function signIn(page: Page, email: string) {
  await page.goto(`${base}/admin/login`)
  await page.fill('#field-email', email)
  await page.fill('#field-password', PASSWORD)
  await page.click('button[type="submit"]')
  await page.waitForURL(/\/admin(?!\/login)/, { timeout: 90_000 })
}

test.describe('Admin accounts: Name, Last Name; JioAICloud', () => {
  test.describe.configure({ mode: 'serial', timeout: 180_000 })
  test.skip(({ isMobile }) => isMobile, 'The admin is checked on desktop.')

  test.beforeAll(async () => {
    payload = await getPayload({ config })
  })

  test.afterAll(async () => {
    await payload.update({ collection: 'users', where: { email: { in: emails } }, data: { accountStatus: 'deactivated' } as never }).catch(() => undefined)
    await payload.delete({ collection: 'users', where: { email: { in: emails } } }).catch(() => undefined)
  })

  test('Create user: Name and Last Name are shown, required and saved; no Mobile Number', async ({ page }) => {
    await signIn(page, await account('sa', { name: 'Form', lastName: 'Admin', role: 'super-admin' }))
    await page.goto(`${base}/admin/collections/users/create`)
    for (const [id, label] of [['name', 'Name'], ['lastName', 'Last Name']]) {
      await expect(page.locator(`#field-${id}`)).toBeVisible({ timeout: 60_000 })
      // Payload's usual label with its required mark.
      await expect(page.locator(`label[for="field-${id}"]`)).toContainText(label)
      await expect(page.locator(`label[for="field-${id}"] .required`)).toHaveCount(1)
    }
    await expect(page.locator('#field-mobile')).toHaveCount(0)
    const newEmail = `${run}-new@test.local`
    emails.push(newEmail)
    await page.locator('#field-email').fill(newEmail)
    await page.locator('#field-password').fill('abc')
    await page.locator('#field-confirm-password').fill('abc')
    // "Email an invitation instead": the typed password is thrown away (otherwise it must meet the policy).
    await page.locator('#field-sendInvitation').check()
    await page.locator('#field-name').fill('Lakshmi')
    // No Role menu any more: the Super Admin tick box, Roles and Their records are on the form.
    await expect(page.locator('#field-role')).toBeHidden()
    await expect(page.locator('#field-fullAccess')).toBeVisible()
    await expect(page.locator('#field-permissionSets')).toBeVisible()
    await expect(page.locator('#field-workRecords')).toBeVisible()
    // Last Name left empty: not saved.
    await page.getByRole('button', { name: 'Save' }).first().click()
    await expect(page.locator('.field-type.text', { has: page.locator('#field-lastName') })).toHaveClass(/error/, { timeout: 30_000 })
    expect((await payload.find({ collection: 'users', where: { email: { equals: newEmail } } })).totalDocs).toBe(0)
    await page.locator('#field-lastName').fill('Patil')
    await expect(page.locator('.field-type.text.error', { has: page.locator('#field-lastName') })).toHaveCount(0, { timeout: 30_000 })
    await page.getByRole('button', { name: 'Save' }).first().click()
    await expect(page).toHaveURL(/\/admin\/collections\/users\/\d+/, { timeout: 60_000 })
    const saved = (await payload.find({ collection: 'users', where: { email: { equals: newEmail } } })).docs[0]
    expect(saved).toMatchObject({ name: 'Lakshmi', lastName: 'Patil', accountStatus: 'invited' })
    // The edit screen shows the saved details.
    await page.reload()
    await expect(page.locator('#field-lastName')).toHaveValue('Patil', { timeout: 60_000 })
  })

  test('the REST API refuses a new account without Last Name', async ({ page }) => {
    await signIn(page, emails[0])
    // Cookie sign-in counts only for requests from the site itself (Payload's CSRF check).
    const res = await page.request.post(`${base}/api/users`, {
      headers: { origin: base },
      data: { email: `${run}-api@test.local`, password: 'Mango-orchard-44!Zx', name: 'Api', role: 'staff' },
    })
    expect(res.status()).toBe(400)
    const paths = ((await res.json()).errors?.[0]?.data?.errors ?? []).map((e: { path: string }) => e.path)
    expect(paths).toContain('lastName')
  })

  for (const [role, extra] of [
    ['super-admin', {}],
    ['staff', {}],
    ['reporter', { coverageLocation: 'nirna' }],
  ] as const) {
    test(`JioAICloud is in the side navigation for ${role} and opens in a new tab`, async ({ page }) => {
      const email = role === 'super-admin' ? emails[0] : await account(role, { name: 'Nav', lastName: role, role, ...extra })
      await signIn(page, email)
      const link = page.locator('#nav-jioaicloud')
      await expect(link).toBeAttached({ timeout: 60_000 })
      await expect(link).toHaveAttribute('href', 'https://www.jioaicloud.com/home')
      await expect(link).toHaveAttribute('target', '_blank')
      await expect(link).toHaveAttribute('rel', 'noopener noreferrer')
      await expect(link).toHaveClass('nav__link')
      await expect(page.locator('iframe[src*="jioaicloud"]')).toHaveCount(0)
    })
  }
})

test.describe('Resident account settings: First name, Last name, Mobile number', () => {
  test.describe.configure({ timeout: 180_000 })

  test('a resident who registered before must add a last name and mobile number when saving details', async ({ page, context }) => {
    const p = await getPayload({ config })
    const email = `${run}-res-${test.info().project.name}@test.local`
    const password = 'Green fields 2026'
    const r = await p.create({
      collection: 'residents',
      data: { email, password, name: 'Old Resident', accountStatus: 'active', _verified: true, preferredLanguage: 'en' } as never,
      disableVerificationEmail: true,
    })
    try {
      expect((await context.request.post(`${base}/api/residents/login`, { data: { email, password } })).status()).toBe(200)
      await page.goto(`${base}/en/resident/profile`)
      const details = page.locator('section', { has: page.locator('h2#details') })
      await expect(details.getByLabel('First name')).toHaveValue('Old Resident', { timeout: 60_000 })
      await expect(details.getByLabel('Last name')).toHaveValue('')
      await details.getByRole('button').last().click()
      await expect(page.locator('#lastName-error')).toHaveText('Please fill in this field.')
      await expect(page.locator('#mobile-error')).toHaveText('Please fill in this field.')
      await details.getByLabel('First name').fill('Old')
      await details.getByLabel('Last name').fill('Resident')
      await details.getByLabel('Mobile number').fill('98450 12345')
      await details.getByRole('button').last().click()
      await expect(details.getByRole('status')).toBeVisible({ timeout: 30_000 })
      await expect
        .poll(async () => {
          const doc = await p.findByID({ collection: 'residents', id: r.id, depth: 0 })
          return [doc.name, doc.lastName, doc.mobile]
        })
        .toEqual(['Old', 'Resident', '+919845012345'])
    } finally {
      await p.delete({ collection: 'residents', id: r.id }).catch(() => undefined)
    }
  })
})
