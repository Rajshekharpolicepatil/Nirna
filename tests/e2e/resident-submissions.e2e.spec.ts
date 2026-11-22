import { expect, type BrowserContext, test } from '@playwright/test'
import { getPayload, type Payload } from 'payload'

import config from '../../src/payload.config.js'
import { fillResidentServicesTexts } from '../helpers/residentServicesTexts.js'

/**
 * Phase 2, Stage 2.5 — My Submissions and the dashboard's recent submissions, in the browser
 * (desktop and mobile), on the LOCAL test server and database. Submissions are made on the server
 * as the resident (the forms themselves are covered by the service tests). Everything created
 * here is removed afterwards.
 */
const base = process.env.E2E_BASE_URL || 'http://localhost:3100'
const run = `ph${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
const PASSWORD = 'Mango-grove-3381-Kt'
let payload: Payload
const made = { residents: [] as number[], categories: [] as number[] }
let category: number

const octet = () => Math.floor(Math.random() * 250) + 1
test.use({ extraHTTPHeaders: { 'x-real-ip': `10.${octet()}.${octet()}.${octet()}` } })

type Resident = { id: number; email: string } & Record<string, unknown>
async function makeResident(tag: string, language: 'en' | 'kn' = 'en'): Promise<Resident> {
  const email = `ph-${tag}-${test.info().project.name}-${run}@test.local`
  const r = await payload.create({
    collection: 'residents',
    data: { email, password: PASSWORD, name: `History ${tag}`, accountStatus: 'active', _verified: true, preferredLanguage: language } as never,
    disableVerificationEmail: true,
  })
  made.residents.push(r.id)
  return { ...r, email }
}
async function signIn(context: BrowserContext, email: string) {
  expect((await context.request.post(`${base}/api/residents/login`, { data: { email, password: PASSWORD } })).status()).toBe(200)
}
/** Sent as the resident, exactly as the service forms do (one after another, so the order is known). */
async function send(me: Resident, kind: 'complaint' | 'panchayat_feedback' | 'project_suggestion', title: string) {
  const data =
    kind === 'project_suggestion'
      ? { kind, projectName: 'Village tank', issueType: 'suggestion', title, description: 'Details of this suggestion.' }
      : { kind, category, title, description: 'Details of this submission.' }
  return payload.create({
    collection: 'resident-submissions',
    data: data as never,
    overrideAccess: false,
    user: { ...me, collection: 'residents' } as never,
    context: { residentServiceAction: 'create' },
  })
}

/** The titles of the cards in the list, top to bottom. */
const cards = (page: import('@playwright/test').Page) => page.locator('main a[href*="/resident/submissions/"]')
const titles = async (page: import('@playwright/test').Page) => cards(page).locator('> span.font-semibold').allTextContents()

test.describe('My submissions', () => {
  test.describe.configure({ mode: 'serial', timeout: 240_000 })
  let me: Resident
  let other: Resident
  /** Oldest first, as sent. */
  const sent: { kind: string; title: string }[] = []

  test.beforeAll(async () => {
    payload = await getPayload({ config })
    await fillResidentServicesTexts(payload)
    const c = await payload.create({
      collection: 'complaint-categories',
      locale: 'en',
      data: { name: `Water ${run}`, status: 'active', usedFor: ['complaint', 'feedback'] } as never,
    })
    made.categories.push(c.id)
    category = c.id
    me = await makeResident('main')
    other = await makeResident('other')
    // 12 in all: 5 complaints, 4 feedback, 3 project suggestions, mixed in time.
    const plan = ['complaint', 'panchayat_feedback', 'project_suggestion', 'complaint', 'panchayat_feedback', 'complaint', 'project_suggestion', 'panchayat_feedback', 'complaint', 'project_suggestion', 'panchayat_feedback', 'complaint'] as const
    for (const [i, kind] of plan.entries()) {
      const title = `Item ${String(i + 1).padStart(2, '0')} ${kind} ${run}`
      await send(me, kind, title)
      sent.push({ kind, title })
    }
    await send(other, 'complaint', `Someone else ${run}`)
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

  test('signed out, the page sends you to sign in', async ({ page }) => {
    await page.goto(`${base}/en/resident/submissions`)
    await expect(page).toHaveURL(/\/en\/(account\/)?login/, { timeout: 60_000 })
  })

  test('the dashboard shows the three newest, and "See all" opens My submissions', async ({ page, context }) => {
    await signIn(context, me.email)
    await page.goto(`${base}/en/resident/dashboard`)
    const recent = page.locator('section', { has: page.locator('h2#recent-submissions') })
    await expect(recent.getByRole('heading', { name: 'My recent submissions' })).toBeVisible({ timeout: 60_000 })
    const newest = sent.slice(-3).reverse().map((s) => s.title)
    await expect(recent.locator('a[href*="/resident/submissions/"] > span.font-semibold')).toHaveText(newest)
    await expect(recent.getByText(`Someone else ${run}`)).toHaveCount(0)
    await recent.getByRole('link', { name: 'See all' }).click()
    await expect(page).toHaveURL(/\/en\/resident\/submissions$/, { timeout: 60_000 })
    await expect(page.getByRole('heading', { level: 1, name: 'My submissions' })).toBeVisible()
  })

  test('all of them, newest first, ten a page, with Previous and Next', async ({ page, context }) => {
    await signIn(context, me.email)
    await page.goto(`${base}/en/resident/submissions`)
    // The menu marks where you are.
    await expect(page.getByRole('link', { name: 'My submissions' }).first()).toHaveAttribute('aria-current', 'page')
    const filters = page.getByRole('navigation', { name: 'Show' })
    await expect(filters.getByRole('link', { name: 'All' })).toHaveAttribute('aria-current', 'page')

    const newestFirst = [...sent].reverse().map((s) => s.title)
    expect(await titles(page)).toEqual(newestFirst.slice(0, 10))
    await expect(page.getByText(`Someone else ${run}`)).toHaveCount(0)
    // Each card names its service and its reference.
    await expect(cards(page).first()).toContainText(/CP-\d{4}-\d{6}.*Complaint/)

    const pages = page.getByRole('navigation', { name: 'Pages' })
    await expect(pages).toContainText('Page 1 of 2')
    await expect(pages.getByRole('link', { name: /Previous/ })).toHaveCount(0)
    await pages.getByRole('link', { name: /Next/ }).click()
    await expect(page).toHaveURL(/\/en\/resident\/submissions\?page=2$/, { timeout: 60_000 })
    await expect(pages).toContainText('Page 2 of 2')
    expect(await titles(page)).toEqual(newestFirst.slice(10))
    await expect(pages.getByRole('link', { name: /Next/ })).toHaveCount(0)
    await pages.getByRole('link', { name: /Previous/ }).click()
    await expect(page).toHaveURL(/\/en\/resident\/submissions$/, { timeout: 60_000 })
  })

  test('the filters show one service at a time, and work with the keyboard', async ({ page, context }) => {
    await signIn(context, me.email)
    await page.goto(`${base}/en/resident/submissions`)
    const filters = page.getByRole('navigation', { name: 'Show' })

    await filters.getByRole('link', { name: 'Complaints' }).click()
    await expect(page).toHaveURL(/\?type=complaints$/, { timeout: 60_000 })
    await expect(filters.getByRole('link', { name: 'Complaints' })).toHaveAttribute('aria-current', 'page')
    const complaints = sent.filter((s) => s.kind === 'complaint').reverse().map((s) => s.title)
    expect(await titles(page)).toEqual(complaints)
    await expect(page.getByRole('navigation', { name: 'Pages' })).toHaveCount(0)

    // Keyboard: focus the "Project suggestions" filter and press Enter.
    await filters.getByRole('link', { name: 'Project suggestions' }).focus()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\?type=projects$/, { timeout: 60_000 })
    expect(await titles(page)).toEqual(sent.filter((s) => s.kind === 'project_suggestion').reverse().map((s) => s.title))

    await filters.getByRole('link', { name: 'Panchayat feedback' }).click()
    await expect(page).toHaveURL(/\?type=feedback$/, { timeout: 60_000 })
    expect(await titles(page)).toEqual(sent.filter((s) => s.kind === 'panchayat_feedback').reverse().map((s) => s.title))

    // A card opens the submission itself.
    await cards(page).first().click()
    await expect(page).toHaveURL(/\/en\/resident\/submissions\/FB-\d{4}-\d{6}$/, { timeout: 60_000 })
  })

  test('odd addresses are handled safely', async ({ page, context }) => {
    await signIn(context, me.email)
    // Unknown filter and a nonsense page: everything, page 1.
    await page.goto(`${base}/en/resident/submissions?type=secret&page=abc`)
    await expect(page.getByRole('navigation', { name: 'Show' }).getByRole('link', { name: 'All' })).toHaveAttribute('aria-current', 'page')
    expect(await titles(page)).toHaveLength(10)
    // Past the end (an old bookmark): the last page.
    await page.goto(`${base}/en/resident/submissions?page=99`)
    await expect(page).toHaveURL(/\?page=2$/, { timeout: 60_000 })
    expect(await titles(page)).toHaveLength(2)
  })

  test('someone with nothing sent sees a friendly empty message', async ({ page, context }) => {
    const fresh = await makeResident('empty')
    await signIn(context, fresh.email)
    await page.goto(`${base}/en/resident/submissions`)
    await expect(page.getByText('You have not sent anything yet.')).toBeVisible({ timeout: 60_000 })
    await page.goto(`${base}/en/resident/submissions?type=complaints`)
    await expect(page.getByText('Nothing of this kind yet.')).toBeVisible()
  })

  test('the Kannada page uses Kannada words', async ({ page, context }) => {
    await signIn(context, me.email)
    await page.goto(`${base}/kn/resident/submissions?type=complaints`)
    await expect(page.getByRole('heading', { level: 1, name: 'ನನ್ನ ಸಲ್ಲಿಕೆಗಳು' })).toBeVisible({ timeout: 60_000 })
    await expect(page.getByRole('navigation', { name: 'ತೋರಿಸಿ' }).getByRole('link', { name: 'ದೂರುಗಳು' })).toHaveAttribute('aria-current', 'page')
    await expect(cards(page).first()).toContainText('ದೂರು')
  })

  test('on a phone the page fits the screen', async ({ page, context }) => {
    test.skip(test.info().project.name !== 'mobile', 'phone layout only')
    await signIn(context, me.email)
    await page.goto(`${base}/en/resident/submissions`)
    await expect(page.getByRole('heading', { level: 1, name: 'My submissions' })).toBeVisible({ timeout: 60_000 })
    const width = await page.evaluate(() => document.documentElement.scrollWidth)
    expect(width).toBeLessThanOrEqual((page.viewportSize()?.width ?? 0) + 1)
  })
})
