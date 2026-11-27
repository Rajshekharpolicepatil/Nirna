import { expect, type BrowserContext, test } from '@playwright/test'
import { getPayload, type Payload } from 'payload'

import { projectReference } from '../../src/lib/development/projects.js'
import config from '../../src/payload.config.js'
import { fillDevelopmentTexts } from '../helpers/developmentTexts.js'

/**
 * Phase 3, Stage 3.2 — Development projects in the browser (desktop and mobile), on the LOCAL
 * test server and database. Test records only (test coordinates), removed afterwards.
 */
const base = process.env.E2E_BASE_URL || 'http://localhost:3100'
const run = `de${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
const PASSWORD = 'Peepal-court-7731-Hx'
let payload: Payload
const made = { projects: [] as number[], documents: [] as number[], years: [] as number[], residents: [] as number[], submissions: [] as number[] }
let live: { id: number; createdAt: string }
let reference = ''
let publicDocUrl = ''
let internalDocUrl = ''

/** A small but well-formed PDF (Payload checks header, cross-reference table and end marker). */
const PDF = (() => {
  const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] >>']
  let out = '%PDF-1.4\n'
  const offsets: number[] = []
  objs.forEach((o, i) => {
    offsets.push(out.length)
    out += `${i + 1} 0 obj ${o} endobj\n`
  })
  const xref = out.length
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((n) => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}`
  out += `trailer << /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(out, 'latin1')
})()

test.describe('Development projects', () => {
  test.describe.configure({ mode: 'serial', timeout: 240_000 })

  test.beforeAll(async () => {
    payload = await getPayload({ config })
    await fillDevelopmentTexts(payload)
    const year = await payload.create({ collection: 'financial-years', data: { label: `20${80 + (Date.now() % 15)}-${81 + (Date.now() % 15)}` } as never, overrideAccess: true }).catch(async () =>
      (await payload.find({ collection: 'financial-years', limit: 1, overrideAccess: true })).docs[0]!,
    )
    if (!made.years.includes(year.id)) made.years.push(year.id)
    const p = await payload.create({
      collection: 'development-projects',
      locale: 'en',
      draft: true,
      data: {
        title: `Ward 3 drain ${run}`,
        summary: 'A covered drain along the school road.',
        category: 'sanitation',
        status: 'approved',
        progressPercent: 40,
        estimatedCost: 1250000,
        approvedBudget: 1200000.5,
        financialYear: year.id,
        implementingAgency: 'Taluk Engineering Works',
        agencyContact: 'Contractor phone 98450 33333',
        internalNotes: 'Invoice not yet checked',
        latitude: 17.7051,
        longitude: 77.3051,
        coordinatesVerified: true,
      } as never,
      overrideAccess: true,
    })
    made.projects.push(p.id)
    await payload.update({ collection: 'development-projects', id: p.id, locale: 'kn', draft: true, data: { title: `ವಾರ್ಡ್ 3 ಚರಂಡಿ ${run}` } as never, overrideAccess: true })
    live = await payload.update({ collection: 'development-projects', id: p.id, locale: 'en', data: { _status: 'published' } as never, overrideAccess: true })
    reference = projectReference(live.id, live.createdAt)
    const draft = await payload.create({ collection: 'development-projects', locale: 'en', draft: true, data: { title: `Secret draft ${run}`, category: 'roads' } as never, overrideAccess: true })
    made.projects.push(draft.id)
    await payload.create({ collection: 'project-updates', locale: 'en', data: { project: p.id, title: `Trench dug ${run}`, text: 'Half of the trench is ready.', progressPercent: 40, date: new Date().toISOString() } as never, overrideAccess: true })
    await payload.create({ collection: 'project-updates', locale: 'en', data: { project: p.id, title: `Internal check ${run}`, visibility: 'internal', date: new Date().toISOString() } as never, overrideAccess: true })
    const mkDoc = async (title: string, visibility: string) => {
      const d = await payload.create({
        collection: 'documents',
        locale: 'en',
        data: { title, kind: 'sanction', visibility, project: p.id } as never,
        file: { data: PDF, mimetype: 'application/pdf', name: `${title.replace(/\W+/g, '-')}.pdf`, size: PDF.length },
        overrideAccess: true,
      })
      made.documents.push(d.id)
      return new URL(d.url!, base).pathname
    }
    publicDocUrl = await mkDoc(`Sanction order ${run}`, 'public')
    internalDocUrl = await mkDoc(`Estimate ${run}`, 'internal')
  })

  test.afterAll(async () => {
    await payload.delete({ collection: 'notifications', where: { recipientResident: { in: made.residents } }, overrideAccess: true }).catch(() => undefined)
    for (const id of made.documents) await payload.delete({ collection: 'documents', id, overrideAccess: true }).catch(() => undefined)
    await payload.delete({ collection: 'project-updates', where: { project: { in: made.projects } }, overrideAccess: true }).catch(() => undefined)
    for (const id of made.projects) await payload.delete({ collection: 'development-projects', id, overrideAccess: true }).catch(() => undefined)
    if (made.submissions.length) {
      await payload.delete({ collection: 'submission-updates', where: { submission: { in: made.submissions } }, overrideAccess: true }).catch(() => undefined)
      await payload.delete({ collection: 'resident-submissions', where: { id: { in: made.submissions } }, overrideAccess: true }).catch(() => undefined)
    }
    for (const id of made.residents) await payload.delete({ collection: 'residents', id }).catch(() => undefined)
    for (const id of made.years) await payload.delete({ collection: 'financial-years', id, overrideAccess: true }).catch(() => undefined)
  })

  test('the list shows published projects only, with search and filters, in both languages', async ({ page }) => {
    await page.goto(`${base}/en/development/projects`)
    await expect(page.getByRole('heading', { level: 1, name: 'Development projects' })).toBeVisible({ timeout: 60_000 })
    await expect(page.getByText(`Ward 3 drain ${run}`)).toBeVisible()
    await expect(page.getByText(`Secret draft ${run}`)).toHaveCount(0)

    // Search by reference, then a filter that excludes it.
    await page.getByRole('searchbox', { name: 'Search projects' }).fill(reference)
    await page.getByRole('button', { name: 'Search', exact: true }).click()
    await expect(page).toHaveURL(new RegExp(`q=${reference}`), { timeout: 60_000 })
    await expect(page.locator('main a[href*="/development/projects/DP-"]')).toHaveCount(1)
    await page.goto(`${base}/en/development/projects?q=${reference}&status=completed`)
    await expect(page.getByText('No projects match these filters.')).toBeVisible()

    await page.goto(`${base}/kn/development/projects?q=${reference}`)
    await expect(page.getByRole('heading', { level: 1, name: 'ಅಭಿವೃದ್ಧಿ ಕಾಮಗಾರಿಗಳು' })).toBeVisible({ timeout: 60_000 })
    await expect(page.getByText(`ವಾರ್ಡ್ 3 ಚರಂಡಿ ${run}`)).toBeVisible()
    await expect(page.locator('main li').getByText('ಮಂಜೂರಾಗಿದೆ')).toBeVisible()
  })

  test('the project page shows public facts, money, progress and updates — never internal details', async ({ page }) => {
    await page.goto(`${base}/en/development/projects/${reference}`)
    await expect(page.getByRole('heading', { level: 1, name: `Ward 3 drain ${run}` })).toBeVisible({ timeout: 60_000 })
    const main = page.locator('main')
    await expect(main).toContainText(reference)
    await expect(main).toContainText('Taluk Engineering Works')
    await expect(main).toContainText('₹12,50,000')
    await expect(main).toContainText('₹12,00,000.50')
    await expect(page.getByRole('progressbar', { name: 'Progress' }).first()).toHaveAttribute('aria-valuenow', '40')
    await expect(main).toContainText(`Trench dug ${run}`)
    for (const secret of ['98450 33333', 'Invoice not yet checked', `Internal check ${run}`, `Estimate ${run}`]) await expect(main, secret).not.toContainText(secret)
    // Wrong year in the reference, or a draft: not found.
    expect((await page.goto(`${base}/en/development/projects/${reference.replace(/DP-\d{4}/, 'DP-1999')}`))?.status()).toBe(404)
  })

  test('documents: the public one downloads; the internal one is refused, even by direct link', async ({ page, request }) => {
    await page.goto(`${base}/en/development/projects/${reference}`)
    const link = page.getByRole('link', { name: new RegExp(`Sanction order ${run}`) })
    await expect(link).toBeVisible({ timeout: 60_000 })
    const ok = await request.get(`${base}${publicDocUrl}`)
    expect(ok.status()).toBe(200)
    expect(ok.headers()['content-type']).toContain('application/pdf')
    expect(ok.headers()['cache-control']).toMatch(/no-store|private|max-age=0/)
    const refused = await request.get(`${base}${internalDocUrl}`)
    expect([401, 403, 404]).toContain(refused.status())
  })

  test('published projects with verified coordinates appear on the village map in their own group', async ({ page }) => {
    await page.goto(`${base}/en/map`)
    await expect(page.getByRole('button', { name: 'Development projects', exact: true })).toBeVisible({ timeout: 60_000 })
    const label = page.locator('.nirna-map-label', { hasText: `Ward 3 drain ${run}` })
    await expect(label).toHaveCount(1, { timeout: 30_000 })
    await expect(page.getByText(`Secret draft ${run}`)).toHaveCount(0)
  })

  test("a resident sees that their suggestion became part of a published project", async ({ page, context, isMobile }) => {
    test.skip(isMobile, 'covered once on desktop')
    const email = `de-res-${run}@test.local`
    const r = await payload.create({ collection: 'residents', data: { email, password: PASSWORD, name: 'Lane Resident', accountStatus: 'active', _verified: true, preferredLanguage: 'en' } as never, disableVerificationEmail: true })
    made.residents.push(r.id)
    const sugg = await payload.create({
      collection: 'resident-submissions',
      data: { kind: 'project_suggestion', projectName: 'Drain', issueType: 'suggestion', title: 'Cover the drain', description: 'The open drain is unsafe for children.' } as never,
      overrideAccess: false,
      user: { ...r, collection: 'residents' } as never,
      context: { residentServiceAction: 'create' },
    })
    made.submissions.push(sugg.id)
    await payload.update({ collection: 'development-projects', id: live.id, locale: 'en', data: { linkedSuggestions: [sugg.id], _status: 'published' } as never, overrideAccess: true })
    const ref = (await payload.findByID({ collection: 'resident-submissions', id: sugg.id, depth: 0, overrideAccess: true })).reference!
    await signIn(context, email)
    await page.goto(`${base}/en/resident/submissions/${ref}`)
    const banner = page.getByRole('link', { name: new RegExp(`part of the project Ward 3 drain ${run}`) })
    await expect(banner).toBeVisible({ timeout: 60_000 })
    await expect(banner).toHaveAttribute('href', `/en/development/projects/${reference}`)
  })

  test('on a phone the list fits the screen', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'phone layout only')
    await page.goto(`${base}/en/development/projects`)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 60_000 })
    const width = await page.evaluate(() => document.documentElement.scrollWidth)
    expect(width).toBeLessThanOrEqual((page.viewportSize()?.width ?? 0) + 1)
  })
})

async function signIn(context: BrowserContext, email: string) {
  expect((await context.request.post(`${base}/api/residents/login`, { data: { email, password: PASSWORD } })).status()).toBe(200)
}
