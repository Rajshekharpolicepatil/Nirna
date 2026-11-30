import { expect, type BrowserContext, type Page, test } from '@playwright/test'
import { getPayload, type Payload } from 'payload'

import { RESIDENT_SERVICE_ACTION } from '../../src/access/submissions.js'
import config from '../../src/payload.config.js'
import { fillResidentServicesTexts } from '../helpers/residentServicesTexts.js'

/**
 * Phase 2, Stage 2.2 — Panchayat Feedback in the browser (desktop and mobile), against the LOCAL
 * test server and database. Staff steps are made directly on the server (the admin is covered by
 * the integration tests). Everything created here is removed afterwards.
 */
const base = process.env.E2E_BASE_URL || 'http://localhost:3100'
const run = `pf${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
const PASSWORD = 'Jasmine-lane-4471-Rt'
let payload: Payload
const made = { residents: [] as number[], categories: [] as number[] }

const octet = () => Math.floor(Math.random() * 250) + 1
test.use({ extraHTTPHeaders: { 'x-real-ip': `10.${octet()}.${octet()}.${octet()}` } })

async function makeResident(tag: string) {
  const email = `pf-${tag}-${test.info().project.name}-${run}@test.local`
  const r = await payload.create({
    collection: 'residents',
    data: { email, password: PASSWORD, name: `Feedback ${tag}`, accountStatus: 'active', _verified: true, preferredLanguage: 'en' } as never,
    disableVerificationEmail: true,
  })
  made.residents.push(r.id)
  return { ...r, email }
}

async function signIn(context: BrowserContext, email: string) {
  const res = await context.request.post(`${base}/api/residents/login`, { data: { email, password: PASSWORD } })
  expect(res.status()).toBe(200)
}

const stored = async (reference: string) =>
  (await payload.find({ collection: 'resident-submissions', where: { reference: { equals: reference } }, depth: 0, overrideAccess: true })).docs[0]

/** Collect security-policy reports (K15) seen by the page. */
const watchPolicy = (page: Page) =>
  page.addInitScript(() => {
    const seen: string[] = []
    ;(window as unknown as { __csp: string[] }).__csp = seen
    document.addEventListener('securitypolicyviolation', (e) => seen.push(`${e.effectiveDirective} ${e.blockedURI}`))
  })
const policyReports = (page: Page) => page.evaluate(() => (window as unknown as { __csp: string[] }).__csp)

test.describe('Panchayat feedback for residents', () => {
  test.describe.configure({ mode: 'serial', timeout: 180_000 })

  test.beforeAll(async () => {
    payload = await getPayload({ config })
    await fillResidentServicesTexts(payload)
    const c = await payload.create({ collection: 'complaint-categories', locale: 'en', data: { name: `Office hours ${run}`, status: 'active', usedFor: ['feedback'] } as never })
    await payload.update({ collection: 'complaint-categories', id: c.id, locale: 'kn', data: { name: `ಕಚೇರಿ ಸಮಯ ${run}` } as never })
    made.categories.push(c.id)
  })

  test.afterAll(async () => {
    const subs = await payload.find({ collection: 'resident-submissions', where: { resident: { in: made.residents } }, limit: 500, depth: 0, overrideAccess: true })
    const ids = subs.docs.map((d) => d.id)
    await payload.delete({ collection: 'notifications', where: { recipientResident: { in: made.residents } }, overrideAccess: true }).catch(() => undefined)
    if (ids.length) {
      await payload.delete({ collection: 'submission-updates', where: { submission: { in: ids } }, overrideAccess: true }).catch(() => undefined)
      await payload.delete({ collection: 'resident-submissions', where: { id: { in: ids } }, overrideAccess: true }).catch(() => undefined)
    }
    for (const id of made.categories) await payload.delete({ collection: 'complaint-categories', id }).catch(() => undefined)
    for (const id of made.residents) await payload.delete({ collection: 'residents', id }).catch(() => undefined)
  })

  test('send feedback, follow it, answer a question, then withdraw it', async ({ page, context }) => {
    const me = await makeResident('main')
    await signIn(context, me.email)
    await watchPolicy(page)

    // The dashboard card is open and leads to the service.
    await page.goto(`${base}/en/resident/dashboard`)
    const card = page.locator('#village-services').locator('..').getByRole('link', { name: /Panchayat feedback/i })
    await expect(card).toBeVisible()
    await card.click()
    // The development server compiles the page on its first visit (can take longer than 5 s).
    await expect(page).toHaveURL(/\/en\/resident\/feedback$/, { timeout: 60_000 })
    await expect(page.getByRole('heading', { level: 1, name: 'Panchayat feedback' })).toBeVisible()

    // Empty form: each field says what is missing, nothing is sent.
    const form = page.locator('section', { has: page.locator('h2#send') })
    await form.getByRole('button', { name: 'Send' }).click()
    await expect(form.getByRole('alert')).toBeVisible()
    expect((await payload.count({ collection: 'resident-submissions', where: { resident: { equals: me.id } }, overrideAccess: true })).totalDocs).toBe(0)

    await form.getByLabel('Category').selectOption({ label: `Office hours ${run}` })
    await form.getByLabel('Title').fill('Open the office earlier')
    await form.getByLabel('Details').fill('Many of us work in the fields from 7 am. Please open the office at 8 on two days a week.')
    await form.getByRole('button', { name: 'Send' }).click()
    const sent = form.getByRole('status')
    await expect(sent).toContainText(/Your reference is FB-\d{4}-\d{6}/)
    const reference = ((await sent.textContent()) ?? '').match(/FB-\d{4}-\d{6}/)![0]
    expect(await stored(reference)).toMatchObject({ status: 'submitted', resident: me.id, language: 'en' })

    // My feedback lists it; its page shows what was sent.
    await page.goto(`${base}/en/resident/feedback`)
    await page.getByRole('link', { name: new RegExp(reference) }).click()
    // The first visit compiles the page on the development server: allow it time.
    await expect(page).toHaveURL(new RegExp(`/en/resident/submissions/${reference}$`), { timeout: 60_000 })
    await expect(page.getByText('Many of us work in the fields', { exact: false })).toBeVisible()
    await expect(page.getByText('Submitted', { exact: true })).toBeVisible()

    // The Panchayat asks for more information; the resident answers on the page.
    const doc = await stored(reference)
    await payload.update({ collection: 'resident-submissions', id: doc.id, data: { status: 'under_review' } as never, overrideAccess: true })
    await payload.update({ collection: 'resident-submissions', id: doc.id, data: { status: 'needs_information' } as never, overrideAccess: true })
    await page.reload()
    const answer = page.locator('section', { has: page.locator('h2#answer') })
    await answer.getByLabel('Your answer').fill('Monday and Thursday would help most.')
    await answer.getByRole('button', { name: 'Send answer' }).click()
    await expect(page.getByRole('status').filter({ hasText: 'Your answer was sent' })).toBeVisible()
    await expect(page.locator('h2#answer')).toHaveCount(0)
    expect((await stored(reference)).status).toBe('under_review')

    // Withdraw (with the "are you sure?" question).
    await page.reload()
    await expect(page.getByText('Monday and Thursday would help most.')).toBeVisible()
    const withdraw = page.locator('section', { has: page.locator('h2#withdraw') })
    page.once('dialog', (d) => d.accept())
    await withdraw.getByRole('button', { name: 'Withdraw' }).click()
    await expect(page.getByRole('status').filter({ hasText: 'withdrawn' })).toBeVisible()
    await expect(page.locator('h2#withdraw')).toHaveCount(0)
    expect((await stored(reference)).status).toBe('withdrawn')

    expect(await policyReports(page)).toEqual([])
  })

  test('another resident cannot open someone else’s submission page', async ({ page, browser }) => {
    const owner = await makeResident('owner')
    const doc = await payload.create({
      collection: 'resident-submissions',
      data: { kind: 'panchayat_feedback', category: made.categories[0], title: 'Private matter here', description: 'Only the owner should see this text.' } as never,
      overrideAccess: false,
      user: { ...owner, collection: 'residents' } as never,
      context: { [RESIDENT_SERVICE_ACTION]: 'create' },
    })
    const reference = (await payload.findByID({ collection: 'resident-submissions', id: doc.id, depth: 0 })).reference!
    const other = await makeResident('other')
    const ctx = await browser.newContext()
    await signIn(ctx, other.email)
    const otherPage = await ctx.newPage()
    const res = await otherPage.goto(`${base}/en/resident/submissions/${reference}`)
    expect(res?.status()).toBe(404)
    await expect(otherPage.getByText('Only the owner should see this text.')).toHaveCount(0)
    await ctx.close()
    // Signed out: sent to sign in.
    await page.goto(`${base}/en/resident/submissions/${reference}`)
    await expect(page).toHaveURL(/\/en\/login/)
  })

  test('the daily limit per resident is enforced on the server', async ({ page, context }) => {
    const busy = await makeResident('busy')
    for (let i = 0; i < 5; i++) {
      await payload.create({
        collection: 'resident-submissions',
        data: { kind: 'panchayat_feedback', category: made.categories[0], title: `Earlier note ${i}`, description: 'An earlier message today.' } as never,
        overrideAccess: false,
        user: { ...busy, collection: 'residents' } as never,
        context: { [RESIDENT_SERVICE_ACTION]: 'create' },
      })
    }
    await signIn(context, busy.email)
    await page.goto(`${base}/en/resident/feedback`)
    const form = page.locator('section', { has: page.locator('h2#send') })
    await form.getByLabel('Category').selectOption({ label: `Office hours ${run}` })
    await form.getByLabel('Title').fill('One more message')
    await form.getByLabel('Details').fill('This is the sixth message today.')
    await form.getByRole('button', { name: 'Send' }).click()
    await expect(form.getByRole('alert')).toBeVisible()
    expect((await payload.count({ collection: 'resident-submissions', where: { resident: { equals: busy.id } }, overrideAccess: true })).totalDocs).toBe(5)
  })

  test('the Kannada page uses Kannada words and the Kannada category name', async ({ page, context }) => {
    const kn = await makeResident('kn')
    await signIn(context, kn.email)
    await page.goto(`${base}/kn/resident/feedback`)
    await expect(page.getByRole('heading', { level: 1, name: 'ಪಂಚಾಯಿತಿ ಪ್ರತಿಕ್ರಿಯೆ' })).toBeVisible()
    await expect(page.getByRole('option', { name: `ಕಚೇರಿ ಸಮಯ ${run}` })).toHaveCount(1)
  })
})
