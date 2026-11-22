import { expect, type BrowserContext, test } from '@playwright/test'
import { getPayload, type Payload } from 'payload'

import config from '../../src/payload.config.js'
import { fillResidentServicesTexts } from '../helpers/residentServicesTexts.js'

/**
 * Phase 2, Stage 2.3 — Development Project Suggestions in the browser (desktop and mobile), on the
 * LOCAL test server and database. Everything created here is removed afterwards.
 */
const base = process.env.E2E_BASE_URL || 'http://localhost:3100'
const run = `pp${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
const PASSWORD = 'Banyan-square-3390-Kd'
let payload: Payload
const residents: number[] = []

const octet = () => Math.floor(Math.random() * 250) + 1
test.use({ extraHTTPHeaders: { 'x-real-ip': `10.${octet()}.${octet()}.${octet()}` } })

async function makeResident(tag: string, language: 'en' | 'kn' = 'en') {
  const email = `pp-${tag}-${test.info().project.name}-${run}@test.local`
  const r = await payload.create({
    collection: 'residents',
    data: { email, password: PASSWORD, name: `Projects ${tag}`, accountStatus: 'active', _verified: true, preferredLanguage: language } as never,
    disableVerificationEmail: true,
  })
  residents.push(r.id)
  return { ...r, email }
}
async function signIn(context: BrowserContext, email: string) {
  expect((await context.request.post(`${base}/api/residents/login`, { data: { email, password: PASSWORD } })).status()).toBe(200)
}

test.describe('Project suggestions for residents', () => {
  test.describe.configure({ mode: 'serial', timeout: 180_000 })

  test.beforeAll(async () => {
    payload = await getPayload({ config })
    await fillResidentServicesTexts(payload)
  })

  test.afterAll(async () => {
    const subs = await payload.find({ collection: 'resident-submissions', where: { resident: { in: residents } }, limit: 500, depth: 0, overrideAccess: true })
    const ids = subs.docs.map((d) => d.id)
    await payload.delete({ collection: 'notifications', where: { recipientResident: { in: residents } }, overrideAccess: true }).catch(() => undefined)
    if (ids.length) {
      await payload.delete({ collection: 'submission-updates', where: { submission: { in: ids } }, overrideAccess: true }).catch(() => undefined)
      await payload.delete({ collection: 'resident-submissions', where: { id: { in: ids } }, overrideAccess: true }).catch(() => undefined)
    }
    for (const id of residents) await payload.delete({ collection: 'residents', id }).catch(() => undefined)
  })

  test('from the dashboard card: send a suggestion and see its project details', async ({ page, context }) => {
    const me = await makeResident('main')
    await signIn(context, me.email)
    await page.goto(`${base}/en/resident/dashboard`)
    await page.locator('#village-services').locator('..').getByRole('link', { name: /project suggestions/i }).click()
    await expect(page).toHaveURL(/\/en\/resident\/project-suggestions$/, { timeout: 60_000 })
    await expect(page.getByRole('heading', { level: 1, name: 'Project suggestions' })).toBeVisible()

    const form = page.locator('section', { has: page.locator('h2#send') })
    // Missing project name and topic: refused in the browser, nothing stored.
    await form.getByRole('button', { name: 'Send' }).click()
    await expect(form.getByRole('alert')).toBeVisible()

    await form.getByLabel('Project').fill('Drain on the school road')
    await form.getByLabel('Place (optional)').fill('Near the primary school')
    await form.getByLabel('What is it about?').selectOption({ label: 'The work is delayed' })
    await form.getByLabel('Title').fill('Drain work has stopped')
    await form.getByLabel('Details').fill('Work stopped two months ago and the road floods when it rains.')
    await form.getByRole('button', { name: 'Send' }).click()
    const sent = form.getByRole('status')
    await expect(sent).toContainText(/Your reference is PS-\d{4}-\d{6}/)
    const reference = ((await sent.textContent()) ?? '').match(/PS-\d{4}-\d{6}/)![0]
    const stored = (await payload.find({ collection: 'resident-submissions', where: { reference: { equals: reference } }, depth: 0, overrideAccess: true })).docs[0]
    expect(stored).toMatchObject({ kind: 'project_suggestion', resident: me.id, projectName: 'Drain on the school road', issueType: 'delay', status: 'submitted' })

    await page.goto(`${base}/en/resident/project-suggestions`)
    await page.getByRole('link', { name: new RegExp(reference) }).click()
    await expect(page).toHaveURL(new RegExp(`/en/resident/submissions/${reference}$`), { timeout: 60_000 })
    await expect(page.getByText('Drain on the school road')).toBeVisible()
    await expect(page.getByText('Near the primary school')).toBeVisible()
    await expect(page.getByText('The work is delayed')).toBeVisible()
    // Back leads to the project suggestions page.
    await page.getByRole('link', { name: 'Back', exact: true }).first().click()
    await expect(page).toHaveURL(/\/en\/resident\/project-suggestions$/, { timeout: 60_000 })
  })

  test('"Being looked into" is shown to the resident while the Panchayat checks it', async ({ page, context }) => {
    const me = await makeResident('status')
    const doc = await payload.create({
      collection: 'resident-submissions',
      data: { kind: 'project_suggestion', projectName: 'New well', issueType: 'suggestion', title: 'Dig a new well', description: 'The old one is dry in summer.' } as never,
      overrideAccess: false,
      user: { ...me, collection: 'residents' } as never,
      context: { residentServiceAction: 'create' },
    })
    await payload.update({ collection: 'resident-submissions', id: doc.id, data: { status: 'under_review' } as never, overrideAccess: true })
    await payload.update({ collection: 'resident-submissions', id: doc.id, data: { status: 'in_progress' } as never, overrideAccess: true })
    const reference = (await payload.findByID({ collection: 'resident-submissions', id: doc.id, depth: 0 })).reference!
    await signIn(context, me.email)
    await page.goto(`${base}/en/resident/submissions/${reference}`)
    await expect(page.getByText('Being looked into', { exact: true })).toBeVisible()
    await expect(page.getByText('In progress', { exact: true })).toHaveCount(0)
  })

  test('the Kannada page shows Kannada words', async ({ page, context }) => {
    const kn = await makeResident('kn', 'kn')
    await signIn(context, kn.email)
    await page.goto(`${base}/kn/resident/project-suggestions`)
    await expect(page.getByRole('heading', { level: 1, name: 'ಯೋಜನೆ ಸಲಹೆಗಳು' })).toBeVisible()
    await expect(page.getByRole('option', { name: 'ಕೆಲಸ ವಿಳಂಬವಾಗಿದೆ' })).toHaveCount(1)
  })
})
