import { createHash } from 'node:crypto'

import { expect, test } from '@playwright/test'
import { getPayload, type Payload } from 'payload'

import { matchesStoredPassword } from '../../src/auth/passwordPolicy.js'
import config from '../../src/payload.config.js'

/**
 * Phase 1, K6 and K13 (LOCAL test server and database):
 * - changing the account email on the profile page needs the current password;
 * - the links in account emails only open a page — nothing changes until its button is pressed, so
 *   mail scanners that open links by themselves cannot verify an account or move it.
 */
const base = process.env.E2E_BASE_URL || 'http://localhost:3100'
const run = `pl${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
const PASSWORD = `Quiet harbour ${run}`
let payload: Payload
const ids: number[] = []

const octet = () => Math.floor(Math.random() * 250) + 1
test.use({ extraHTTPHeaders: { 'x-real-ip': `10.${octet()}.${octet()}.${octet()}` } })

async function makeResident(tag: string, extra: Record<string, unknown> = {}) {
  const r = await payload.create({
    collection: 'residents',
    data: {
      email: `pl-${tag}-${run}@test.local`,
      password: PASSWORD,
      name: `Link Test ${tag}`,
      accountStatus: 'active',
      _verified: true,
      preferredLanguage: 'en',
      ...extra,
    } as never,
    disableVerificationEmail: true,
  })
  ids.push(r.id)
  return r
}
const raw = (id: number) =>
  payload.db.findOne<{ id: number; email: string; _verified?: boolean; accountStatus?: string; emailChange?: { newEmail?: string | null } }>({
    collection: 'residents',
    where: { id: { equals: id } },
  })

test.describe('Phase 1 — email change and email links', () => {
  test.describe.configure({ mode: 'serial', timeout: 120_000 })

  test.beforeAll(async () => {
    payload = await getPayload({ config })
  })

  test.afterAll(async () => {
    for (const id of ids) await payload.delete({ collection: 'residents', id }).catch(() => undefined)
  })

  test('K6 — a new email address is accepted only with the right current password', async ({ page, context }) => {
    const r = await makeResident(`change-${test.info().project.name}`)
    expect((await context.request.post(`${base}/api/residents/login`, { data: { email: r.email, password: PASSWORD } })).status()).toBe(200)
    await page.goto(`${base}/en/resident/profile`)
    const panel = page.locator('section', { has: page.locator('h2#email') })
    const newEmail = `pl-moved-${test.info().project.name}-${run}@test.local`
    await panel.getByLabel('New email address').fill(newEmail)

    // Wrong current password: refused, nothing pending.
    await panel.getByLabel('Current password').fill('not my password at all')
    await panel.locator('button[type="submit"]').click()
    await expect(panel.getByRole('alert')).toContainText('The current password is not correct.')
    expect((await raw(r.id))?.emailChange?.newEmail ?? null).toBeNull()

    // Right password: the confirmation link is sent; the address itself has not changed yet.
    await panel.getByLabel('Current password').fill(PASSWORD)
    await panel.locator('button[type="submit"]').click()
    await expect(panel.getByRole('status')).toContainText(newEmail)
    const after = await raw(r.id)
    expect(after?.emailChange?.newEmail).toBe(newEmail)
    expect(after?.email).toBe(r.email)
  })

  test('K13 — opening the confirm-email link changes nothing; pressing its button does', async ({ page }) => {
    const r = await makeResident(`confirm-${test.info().project.name}`)
    // Unique per run (desktop and mobile run at the same time).
    const token = createHash('sha256').update(`confirm-${run}-${test.info().project.name}`).digest('hex')
    const newEmail = `pl-confirmed-${test.info().project.name}-${run}@test.local`
    await payload.db.updateOne({
      collection: 'residents',
      id: r.id,
      data: { emailChange: { newEmail, tokenHash: createHash('sha256').update(token).digest('hex'), expiresAt: new Date(Date.now() + 3_600_000).toISOString() } },
      returning: false,
    })

    await page.goto(`${base}/en/confirm-email?token=${token}`)
    await expect(page.getByRole('button', { name: 'Confirm new email' })).toBeVisible()
    expect((await raw(r.id))?.email).toBe(r.email) // a scanner opening the link changes nothing

    await page.getByRole('button', { name: 'Confirm new email' }).click()
    await expect(page).toHaveURL(/\/en\/confirm-email\?result=ok$/)
    await expect(page.getByText('Your email address has been changed.')).toBeVisible()
    expect((await raw(r.id))?.email).toBe(newEmail)
  })

  test('K13 — opening the verify-email link changes nothing; pressing its button verifies', async ({ page, request }) => {
    const r = await makeResident(`verify-${test.info().project.name}`, { _verified: false, accountStatus: 'pending-verification' })
    const token = createHash('sha256').update(`verify-${run}-${test.info().project.name}`).digest('hex').slice(0, 40)
    await payload.db.updateOne({ collection: 'residents', id: r.id, data: { _verificationToken: token }, returning: false })

    // A plain GET (what a link scanner does) leaves the account unverified.
    expect((await request.get(`${base}/en/verify-email?token=${token}`)).status()).toBe(200)
    await page.goto(`${base}/en/verify-email?token=${token}`)
    let now = await raw(r.id)
    expect(now?._verified).toBeFalsy()
    expect(now?.accountStatus).toBe('pending-verification')

    await page.getByRole('button', { name: 'Confirm email' }).click()
    await expect(page).toHaveURL(/\/en\/verify-email\?result=ok$/)
    now = await raw(r.id)
    expect(now?._verified).toBe(true)
    expect(now?.accountStatus).toBe('active')
  })

  test('K13 — an unknown token shows the "not valid" page', async ({ page }) => {
    await page.goto(`${base}/en/confirm-email?token=${'0'.repeat(64)}`)
    await page.getByRole('button', { name: 'Confirm new email' }).click()
    await expect(page).toHaveURL(/result=invalid$/)
    await expect(page.getByText('This link has expired or has already been used.')).toBeVisible()
  })
})

test.describe('Phase 1 — Content Security Policy (report-only)', () => {
  test.describe.configure({ timeout: 120_000 })

  test('K15 — the site, the map and the admin sign-in load without a single policy report', async ({ page }) => {
    // Report-only violations still raise this event in the page; collect them all.
    await page.addInitScript(() => {
      const seen: string[] = []
      ;(window as unknown as { __csp: string[] }).__csp = seen
      document.addEventListener('securitypolicyviolation', (e) => seen.push(`${e.effectiveDirective} ${e.blockedURI}`))
    })
    for (const [path, ready] of [
      ['/en', 'main'],
      ['/en/map', '.leaflet-container'],
      ['/admin/login', 'form'],
    ] as const) {
      const res = await page.goto(`${base}${path}`)
      expect(res?.headers()['content-security-policy-report-only'], path).toContain("default-src 'self'")
      await page.locator(ready).first().waitFor({ timeout: 60_000 })
      await page.waitForLoadState('networkidle').catch(() => undefined)
      expect(await page.evaluate(() => (window as unknown as { __csp: string[] }).__csp), path).toEqual([])
    }
  })
})

test.describe('Phase 1 — admin "Current password" field (K2)', () => {
  test.describe.configure({ timeout: 180_000 })

  test('shown on your own account, not on someone else’s', async ({ page }) => {
    const p = await getPayload({ config })
    const me = { email: `pl-sa-${test.info().project.name}-${run}@test.local`, password: 'Guava-terrace-55!Lm' }
    const u = await p.create({ collection: 'users', data: { ...me, name: 'Field Check', role: 'super-admin', accountStatus: 'active' } as never })
    await p.update({ collection: 'users', id: u.id, data: { password: me.password, accountStatus: 'active' } as never })
    const other = await p.create({
      collection: 'users',
      data: { email: `pl-st-${test.info().project.name}-${run}@test.local`, password: 'Guava-terrace-56!Lm', name: 'Other Person', role: 'staff', accountStatus: 'active' } as never,
    })
    try {
      await page.goto(`${base}/admin/login`)
      await page.fill('#field-email', me.email)
      await page.fill('#field-password', me.password)
      await page.click('button[type="submit"]')
      await page.waitForURL(/\/admin(?!\/login)/, { timeout: 90_000 })
      await page.goto(`${base}/admin/collections/users/${u.id}`)
      await expect(page.locator('[name="currentPassword"]')).toBeVisible({ timeout: 60_000 })
      await expect(page.locator('[name="currentPassword"]')).toHaveAttribute('type', 'password')
      await page.goto(`${base}/admin/collections/users/${other.id}`)
      await expect(page.locator('#field-name')).toBeVisible({ timeout: 60_000 })
      await expect(page.locator('[name="currentPassword"]')).toHaveCount(0)
    } finally {
      await p.delete({ collection: 'users', id: u.id }).catch(() => undefined)
      await p.delete({ collection: 'users', id: other.id }).catch(() => undefined)
    }
  })

  test('"Add user" with "Email an invitation instead": a short temporary password is accepted and thrown away', async ({ page }) => {
    const p = await getPayload({ config })
    const tag = `${test.info().project.name}-${run}`
    const me = { email: `pl-add-sa-${tag}@test.local`, password: 'Guava-terrace-57!Lm' }
    const sa = await p.create({ collection: 'users', data: { ...me, name: 'Adding Admin', role: 'super-admin', accountStatus: 'active' } as never })
    await p.update({ collection: 'users', id: sa.id, data: { password: me.password, accountStatus: 'active' } as never })
    const newEmail = `pl-added-${tag}@test.local`
    try {
      await page.goto(`${base}/admin/login`)
      await page.fill('#field-email', me.email)
      await page.fill('#field-password', me.password)
      await page.click('button[type="submit"]')
      await page.waitForURL(/\/admin(?!\/login)/, { timeout: 90_000 })
      await page.goto(`${base}/admin/collections/users/create`)
      await page.locator('#field-email').fill(newEmail, { timeout: 60_000 })
      await page.locator('#field-password').fill('abc')
      await page.locator('#field-confirm-password').fill('abc')
      await page.locator('#field-name').fill('Added')
      await page.locator('#field-lastName').fill('Person')
      // "Email an invitation instead": the typed password is thrown away.
      await page.locator('#field-sendInvitation').check()
      // Staff (the default role, News Reporter, would also need a coverage area).
      await page.locator('#field-role').click()
      await page.getByRole('option', { name: 'Panchayat Staff' }).click()
      await page.getByRole('button', { name: 'Save' }).first().click()
      await expect(page).toHaveURL(/\/admin\/collections\/users\/\d+/, { timeout: 60_000 })
      const added = (await p.find({ collection: 'users', where: { email: { equals: newEmail } } })).docs[0]
      expect(added?.accountStatus).toBe('invited')
      const raw = await p.db.findOne<{ id: number; hash?: string; salt?: string }>({ collection: 'users', where: { id: { equals: added!.id } } })
      expect(await matchesStoredPassword(raw!, 'abc')).toBe(false)
    } finally {
      await p.delete({ collection: 'users', where: { email: { in: [me.email, newEmail] } } }).catch(() => undefined)
    }
  })
})
