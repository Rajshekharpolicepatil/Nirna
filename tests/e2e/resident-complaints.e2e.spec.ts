import { expect, type BrowserContext, test } from '@playwright/test'
import { getPayload, type Payload } from 'payload'

import config from '../../src/payload.config.js'
import { fillResidentServicesTexts } from '../helpers/residentServicesTexts.js'

/**
 * Phase 2, Stage 2.4 — Complaints in the browser (desktop and mobile), on the LOCAL test server and
 * database. Staff steps are made directly on the server (the admin rules are covered by the
 * integration tests). Everything created here is removed afterwards.
 */
const base = process.env.E2E_BASE_URL || 'http://localhost:3100'
const run = `pc${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
const PASSWORD = 'Coconut-lane-2290-Mv'
let payload: Payload
const made = { residents: [] as number[], categories: [] as number[], departments: [] as number[], users: [] as number[] }
let admin: { id: number }
/** Replies and notes are added by a person (the Super Admin here), as in the admin. */
const asAdmin = () => ({ overrideAccess: false as const, user: { ...admin, collection: 'users' } as never })

const octet = () => Math.floor(Math.random() * 250) + 1
test.use({ extraHTTPHeaders: { 'x-real-ip': `10.${octet()}.${octet()}.${octet()}` } })

async function makeResident(tag: string, language: 'en' | 'kn' = 'en') {
  const email = `pc-${tag}-${test.info().project.name}-${run}@test.local`
  const r = await payload.create({
    collection: 'residents',
    data: { email, password: PASSWORD, name: `Complaints ${tag}`, accountStatus: 'active', _verified: true, preferredLanguage: language } as never,
    disableVerificationEmail: true,
  })
  made.residents.push(r.id)
  return { ...r, email }
}
async function signIn(context: BrowserContext, email: string) {
  expect((await context.request.post(`${base}/api/residents/login`, { data: { email, password: PASSWORD } })).status()).toBe(200)
}
const stored = async (reference: string) =>
  (await payload.find({ collection: 'resident-submissions', where: { reference: { equals: reference } }, depth: 0, overrideAccess: true })).docs[0]
const staffMove = (id: number, status: string) =>
  payload.update({ collection: 'resident-submissions', id, data: { status } as never, overrideAccess: true })

test.describe('Complaints for residents', () => {
  test.describe.configure({ mode: 'serial', timeout: 240_000 })

  test.beforeAll(async () => {
    payload = await getPayload({ config })
    await fillResidentServicesTexts(payload)
    const d = await payload.create({ collection: 'departments', locale: 'kn', data: { name: `Lights ${run}`, type: 'panchayat', status: 'active' } as never })
    made.departments.push(d.id)
    const c = await payload.create({
      collection: 'complaint-categories',
      locale: 'en',
      data: { name: `Street lights ${run}`, status: 'active', usedFor: ['complaint'], department: d.id, respondWithinDays: 2, resolveWithinDays: 7 } as never,
    })
    await payload.update({ collection: 'complaint-categories', id: c.id, locale: 'kn', data: { name: `ಬೀದಿ ದೀಪ ${run}` } as never })
    made.categories.push(c.id)
    const u = await payload.create({
      collection: 'users',
      data: { email: `pc-sa-${run}@test.local`, password: PASSWORD, name: 'Complaints Admin', role: 'super-admin', accountStatus: 'active' } as never,
    })
    made.users.push(u.id)
    admin = await payload.update({ collection: 'users', id: u.id, data: { accountStatus: 'active' } as never })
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
    for (const id of made.departments) await payload.delete({ collection: 'departments', id }).catch(() => undefined)
    for (const id of made.residents) await payload.delete({ collection: 'residents', id }).catch(() => undefined)
    for (const id of made.users) await payload.delete({ collection: 'users', id }).catch(() => undefined)
  })

  test('make a complaint, see it resolved, rate it, then reopen it', async ({ page, context }) => {
    const me = await makeResident('main')
    await signIn(context, me.email)
    await page.goto(`${base}/en/resident/dashboard`)
    await page.locator('#village-services').locator('..').getByRole('link', { name: /complaints/i }).click()
    await expect(page).toHaveURL(/\/en\/resident\/complaints$/, { timeout: 60_000 })
    await expect(page.getByRole('heading', { level: 1, name: 'Complaints' })).toBeVisible()

    const form = page.locator('section', { has: page.locator('h2#send') })
    await form.getByLabel('Category').selectOption({ label: `Street lights ${run}` })
    await form.getByLabel('Title').fill('Street light broken')
    await form.getByLabel('Details').fill('The light outside house 14 on Temple Street has been off for a week.')
    await form.getByRole('button', { name: 'Send' }).click()
    const sent = form.getByRole('status')
    await expect(sent).toContainText(/Your reference is CP-\d{4}-\d{6}/)
    const reference = ((await sent.textContent()) ?? '').match(/CP-\d{4}-\d{6}/)![0]
    const doc = await stored(reference)
    // Routed to the category's department, with deadlines — all internal.
    expect(doc).toMatchObject({ kind: 'complaint', resident: me.id, status: 'submitted', assignedDepartment: made.departments[0] })
    expect(doc.responseDueAt).toBeTruthy()

    // The Panchayat works on it and resolves it.
    await staffMove(doc.id, 'under_review')
    await staffMove(doc.id, 'in_progress')
    await payload.create({ collection: 'submission-updates', data: { submission: doc.id, type: 'reply', message: 'The bulb was replaced today.' } as never, ...asAdmin() })
    await payload.create({ collection: 'submission-updates', data: { submission: doc.id, type: 'internal_note', message: 'Contractor invoice pending' } as never, ...asAdmin() })
    await staffMove(doc.id, 'resolved')

    await page.goto(`${base}/en/resident/submissions/${reference}`)
    await expect(page.getByText('The bulb was replaced today.')).toBeVisible({ timeout: 60_000 })
    await expect(page.getByText('Contractor invoice pending')).toHaveCount(0)
    await expect(page.getByText('Resolved', { exact: true })).toBeVisible()

    // Rate the resolution.
    const rate = page.locator('section', { has: page.locator('h2#rate') })
    await rate.getByLabel('Your rating').selectOption({ label: '3 — Fair' })
    await rate.getByLabel('Was the problem solved?').selectOption({ label: 'Partly' })
    await rate.getByRole('button', { name: 'Send rating' }).click()
    await expect(page.getByRole('status').filter({ hasText: 'Thank you for your rating.' })).toBeVisible()
    await expect(page.getByText('Your rating: 3 out of 5')).toBeVisible()
    await expect(page.locator('h2#rate')).toHaveCount(0)
    expect(await stored(reference)).toMatchObject({ rating: 3, outcome: 'partially' })

    // Reopen with a reason (after the "are you sure?" question).
    const reopen = page.locator('section', { has: page.locator('h2#reopen') })
    await reopen.getByLabel('What is still wrong?').fill('The light went off again last night.')
    page.once('dialog', (d) => d.accept())
    await reopen.getByRole('button', { name: 'Reopen complaint' }).click()
    await expect(page.getByRole('status').filter({ hasText: 'reopened' })).toBeVisible()
    expect(await stored(reference)).toMatchObject({ status: 'under_review', reopenCount: 1, rating: null })
    await expect(page.getByText('The light went off again last night.')).toBeVisible()
  })

  test('the Kannada complaints page uses Kannada words and the Kannada category', async ({ page, context }) => {
    const kn = await makeResident('kn', 'kn')
    await signIn(context, kn.email)
    await page.goto(`${base}/kn/resident/complaints`)
    await expect(page.getByRole('heading', { level: 1, name: 'ದೂರುಗಳು' })).toBeVisible()
    await expect(page.getByRole('option', { name: `ಬೀದಿ ದೀಪ ${run}` })).toHaveCount(1)
  })
})
