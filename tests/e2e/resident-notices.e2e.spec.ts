import { expect, type BrowserContext, type Page, test } from '@playwright/test'
import { getPayload, type Payload } from 'payload'

import config from '../../src/payload.config.js'
import { fillResidentServicesTexts } from '../helpers/residentServicesTexts.js'

/**
 * Phase 2, Stage 2.6 — notifications paging, the email-copy switch, and place suggestions sent while
 * signed in (linked, shown in My Submissions) or not (unchanged), in the browser (desktop and
 * mobile), on the LOCAL test server and database. Everything created here is removed afterwards.
 */
const base = process.env.E2E_BASE_URL || 'http://localhost:3100'
const run = `pn${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
const PASSWORD = 'Tamarind-row-6604-Hs'
let payload: Payload
const made = { residents: [] as number[] }
const octet = () => Math.floor(Math.random() * 250) + 1
/** Each test its own network address, so the place-suggestion limit (3 an hour) never trips. */
const freshAddress = (context: BrowserContext) => context.setExtraHTTPHeaders({ 'x-real-ip': `10.${octet()}.${octet()}.${octet()}` })

async function makeResident(tag: string) {
  const email = `pn-${tag}-${test.info().project.name}-${run}@test.local`
  const r = await payload.create({
    collection: 'residents',
    data: { email, password: PASSWORD, name: `Notices ${tag}`, accountStatus: 'active', _verified: true, preferredLanguage: 'en' } as never,
    disableVerificationEmail: true,
  })
  made.residents.push(r.id)
  return { ...r, email }
}
async function signIn(context: BrowserContext, email: string) {
  expect((await context.request.post(`${base}/api/residents/login`, { data: { email, password: PASSWORD } })).status()).toBe(200)
}
/** Open the Temples page's suggestion form and send one (after the form's minimum fill time). */
async function suggestPlace(page: Page, placeName: string) {
  await page.goto(`${base}/en/places/temples`)
  await expect(async () => {
    if (!(await page.getByLabel('Name of the place').isVisible())) await page.getByRole('button', { name: 'Suggest a Religious Place' }).click()
    await expect(page.getByLabel('Name of the place')).toBeVisible({ timeout: 1000 })
  }).toPass({ timeout: 60_000 })
  await page.getByLabel('Name of the place').fill(placeName)
  await page.getByLabel('Details').fill('A small shrine beside the old well, open every morning.')
  await page.waitForTimeout(3500)
  await page.getByRole('button', { name: 'Send Suggestion' }).click()
  await expect(page.getByRole('status').filter({ hasText: /thank/i })).toBeVisible({ timeout: 20_000 })
}
const suggestionsNamed = async (placeName: string) =>
  (await payload.find({ collection: 'content-submissions', where: { placeName: { equals: placeName } }, depth: 0, overrideAccess: true })).docs

test.describe('Notifications and place suggestions', () => {
  test.describe.configure({ mode: 'serial', timeout: 240_000 })

  test.beforeAll(async () => {
    payload = await getPayload({ config })
    await fillResidentServicesTexts(payload)
  })

  test.afterAll(async () => {
    await payload.delete({ collection: 'notifications', where: { recipientResident: { in: made.residents } }, overrideAccess: true }).catch(() => undefined)
    await payload.delete({ collection: 'content-submissions', where: { placeName: { like: run } }, overrideAccess: true }).catch(() => undefined)
    for (const id of made.residents) await payload.delete({ collection: 'residents', id }).catch(() => undefined)
  })

  test('notifications come 20 a page, newest first, with Previous and Next', async ({ page, context }) => {
    const me = await makeResident('paging')
    for (let i = 1; i <= 25; i++) {
      await payload.create({
        collection: 'notifications',
        data: { title: `Notice ${String(i).padStart(2, '0')} ${run}`, category: 'announcement', language: 'en', recipientResident: me.id } as never,
        overrideAccess: true,
      })
    }
    await signIn(context, me.email)
    await page.goto(`${base}/en/resident/notifications`)
    await expect(page.getByText(`Notice 25 ${run}`)).toBeVisible({ timeout: 60_000 })
    await expect(page.getByText(`Notice 06 ${run}`)).toBeVisible()
    await expect(page.getByText(`Notice 05 ${run}`)).toHaveCount(0)
    const pages = page.getByRole('navigation', { name: 'Pages' })
    await expect(pages).toContainText('Page 1 of 2')
    await pages.getByRole('link', { name: /Next/ }).click()
    await expect(page).toHaveURL(/\/en\/resident\/notifications\?page=2$/, { timeout: 60_000 })
    await expect(page.getByText(`Notice 05 ${run}`)).toBeVisible()
    await expect(page.getByText(`Notice 01 ${run}`)).toBeVisible()
    await expect(page.getByText(`Notice 06 ${run}`)).toHaveCount(0)
    // Past the end goes to the last page.
    await page.goto(`${base}/en/resident/notifications?page=9`)
    await expect(page).toHaveURL(/\?page=2$/, { timeout: 60_000 })
  })

  test('Settings: the resident can switch email copies off and on again', async ({ page, context }) => {
    const me = await makeResident('email')
    await signIn(context, me.email)
    await page.goto(`${base}/en/resident/profile`)
    const prefs = page.locator('section', { has: page.locator('h2#prefs') })
    const box = prefs.getByLabel(/Also email me when the Panchayat/)
    await expect(box).toBeChecked({ timeout: 60_000 })
    await box.uncheck()
    await prefs.getByRole('button').last().click()
    await expect(prefs.getByRole('status')).toBeVisible()
    await expect.poll(async () => (await payload.findByID({ collection: 'residents', id: me.id, depth: 0 })).emailUpdates).toBe(false)
    await page.reload()
    await expect(prefs.getByLabel(/Also email me when the Panchayat/)).not.toBeChecked()
    await prefs.getByLabel(/Also email me when the Panchayat/).check()
    await prefs.getByRole('button').last().click()
    await expect.poll(async () => (await payload.findByID({ collection: 'residents', id: me.id, depth: 0 })).emailUpdates).toBe(true)
  })

  test('a place suggestion sent while signed in is linked and shows in My Submissions', async ({ page, context }) => {
    await freshAddress(context)
    const me = await makeResident('place')
    await signIn(context, me.email)
    const placeName = `Well shrine ${test.info().project.name} ${run}`
    await suggestPlace(page, placeName)
    const [stored] = await suggestionsNamed(placeName)
    expect(stored?.resident).toBe(me.id)

    await page.goto(`${base}/en/resident/submissions?type=places`)
    const filters = page.getByRole('navigation', { name: 'Show' })
    await expect(filters.getByRole('link', { name: 'Place suggestions' })).toHaveAttribute('aria-current', 'page', { timeout: 60_000 })
    const card = page.locator('main li', { hasText: placeName })
    await expect(card).toContainText('Place suggestion')
    await expect(card).toContainText('Received')
    // Shown once, and only the safe parts (never the details or the office's notes).
    await page.goto(`${base}/en/resident/submissions`)
    await expect(page.locator('main li', { hasText: placeName })).toHaveCount(1)
    await expect(page.getByText('A small shrine beside the old well')).toHaveCount(0)
    // The office's review shows as the new status.
    await payload.update({ collection: 'content-submissions', id: stored!.id, data: { status: 'accepted', adminNotes: 'Checked by phone' } as never, overrideAccess: true })
    await page.reload()
    await expect(page.locator('main li', { hasText: placeName })).toContainText('Added to the website')
    await expect(page.getByText('Checked by phone')).toHaveCount(0)
    // The dashboard's recent list includes it too.
    await page.goto(`${base}/en/resident/dashboard`)
    await expect(page.locator('section', { has: page.locator('h2#recent-submissions') })).toContainText(placeName)
  })

  test('a place suggestion sent while signed out works as before and is not linked', async ({ page, context }) => {
    await freshAddress(context)
    const placeName = `Lake temple ${test.info().project.name} ${run}`
    await suggestPlace(page, placeName)
    const [stored] = await suggestionsNamed(placeName)
    expect(stored).toBeTruthy()
    expect(stored!.resident ?? null).toBeNull()
  })
})
