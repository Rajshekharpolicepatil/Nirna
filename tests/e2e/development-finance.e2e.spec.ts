import { expect, test } from '@playwright/test'
import { getPayload, type Payload } from 'payload'

import { transactionReference } from '../../src/lib/development/finance.js'
import { projectReference } from '../../src/lib/development/projects.js'
import config from '../../src/payload.config.js'
import { fillDevelopmentTexts } from '../helpers/developmentTexts.js'

/**
 * Phase 3, Stage 3.3 — Panchayat finances in the browser (desktop and mobile), on the LOCAL test
 * server and database. Test records only, removed afterwards.
 */
const base = process.env.E2E_BASE_URL || 'http://localhost:3100'
const run = `fe${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
let payload: Payload
const made = { users: [] as number[], projects: [] as number[], years: [] as number[], sources: [] as number[], tx: [] as number[] }
const Y = 2030 + (Date.now() % 10)
const yearLabel = `${Y}-${String((Y + 1) % 100).padStart(2, '0')}`
let yearId = 0
let projectRef = ''
let draftVoucher = ''
let spendRef = ''

test.describe('Panchayat finances', () => {
  test.describe.configure({ mode: 'serial', timeout: 240_000 })

  test.beforeAll(async () => {
    payload = await getPayload({ config })
    await fillDevelopmentTexts(payload)
    const boss = await payload.create({
      collection: 'users',
      data: { email: `fe-boss-${run}@test.local`, password: 'Neem-square-5512-Kd', name: 'Finance Boss', role: 'super-admin', accountStatus: 'active' } as never,
    })
    made.users.push(boss.id)
    const asBoss = { overrideAccess: true, user: { ...boss, collection: 'users' } as never }
    const year =
      (await payload.find({ collection: 'financial-years', where: { label: { equals: yearLabel } }, overrideAccess: true })).docs[0] ??
      (await payload.create({ collection: 'financial-years', data: { label: yearLabel } as never, overrideAccess: true }))
    yearId = year.id
    made.years.push(year.id)
    const src = await payload.create({ collection: 'funding-sources', locale: 'en', data: { name: `15th Finance Commission ${run}`, type: 'central' } as never, overrideAccess: true })
    made.sources.push(src.id)
    await payload.update({ collection: 'funding-sources', id: src.id, locale: 'kn', data: { name: `15ನೇ ಹಣಕಾಸು ಆಯೋಗ ${run}` } as never, overrideAccess: true })
    const p = await payload.create({ collection: 'development-projects', locale: 'en', data: { title: `School tank ${run}`, category: 'water', approvedBudget: 90000, _status: 'published' } as never, overrideAccess: true })
    made.projects.push(p.id)
    projectRef = projectReference(p.id, p.createdAt)

    const add = async (data: Record<string, unknown>, status: 'approved' | 'draft' = 'approved') => {
      const t = await payload.create({
        collection: 'fund-transactions',
        locale: 'en',
        data: { fundingSource: src.id, financialYear: year.id, date: `${Y}-07-0${made.tx.length + 1}T00:00:00.000Z`, description: `Entry ${run}`, ...data } as never,
        ...asBoss,
      })
      made.tx.push(t.id)
      if (status === 'approved') {
        await payload.update({ collection: 'fund-transactions', id: t.id, locale: 'en', data: { approvalStatus: 'submitted' } as never, ...asBoss })
        await payload.update({ collection: 'fund-transactions', id: t.id, locale: 'en', data: { approvalStatus: 'approved' } as never, ...asBoss })
      }
      return t
    }
    await add({ type: 'allocation', amount: 500000 })
    await add({ type: 'receipt', amount: 150000.5, voucherNumber: `RC-${run}` })
    const spend = await add({ type: 'expenditure', amount: 40000, project: p.id, voucherNumber: `EX-${run}-1`, payee: 'Jai Hind Builders' })
    spendRef = transactionReference(spend.id, spend.createdAt)
    const wrong = await add({ type: 'expenditure', amount: 1000, project: p.id, voucherNumber: `EX-${run}-2`, payee: '=HYPERLINK("http://x")' })
    await add({ type: 'reversal', reversalOf: wrong.id })
    draftVoucher = `DRAFT-${run}`
    await add({ type: 'receipt', amount: 777777, voucherNumber: draftVoucher }, 'draft')
  })

  test.afterAll(async () => {
    await payload.delete({ collection: 'notifications', where: { recipientUser: { in: made.users } }, overrideAccess: true }).catch(() => undefined)
    for (const id of [...made.tx].reverse()) await payload.delete({ collection: 'fund-transactions', id, overrideAccess: true }).catch(() => undefined)
    for (const id of made.projects) await payload.delete({ collection: 'development-projects', id, overrideAccess: true }).catch(() => undefined)
    for (const id of made.sources) await payload.delete({ collection: 'funding-sources', id, overrideAccess: true }).catch(() => undefined)
    for (const id of made.years) await payload.delete({ collection: 'financial-years', id, overrideAccess: true }).catch(() => undefined)
    for (const id of made.users) await payload.delete({ collection: 'users', id, overrideAccess: true }).catch(() => undefined)
  })

  test('the finance page shows approved totals and entries only, per year', async ({ page }) => {
    await page.goto(`${base}/en/development/finance`)
    await expect(page.getByRole('heading', { level: 1, name: 'Panchayat finances' })).toBeVisible({ timeout: 60_000 })
    await page.getByLabel('Financial year').selectOption({ label: yearLabel })
    await page.getByRole('button', { name: 'Show', exact: true }).click()
    await expect(page).toHaveURL(new RegExp(`year=${yearId}`))

    const sources = page.locator('section[aria-labelledby="by-source"]')
    const row = sources.getByRole('row', { name: new RegExp(`15th Finance Commission ${run}`) })
    // Allocated 5,00,000 · received 1,50,000.50 (none with documents) · spent 40,000 (the 1,000 was reversed) · balance 1,10,000.50.
    for (const amount of ['₹5,00,000', '₹1,50,000.50', '₹40,000', '₹1,10,000.50']) await expect(row).toContainText(amount)

    const projects = page.locator('section[aria-labelledby="by-project"]')
    await expect(projects.getByRole('row', { name: new RegExp(`School tank ${run}`) })).toContainText('₹40,000')

    const entries = page.locator('section[aria-labelledby="entries"]')
    await expect(entries).toContainText(spendRef)
    await expect(entries).toContainText('Jai Hind Builders')
    await expect(entries.getByText('Reversal', { exact: false }).first()).toBeVisible()
    await expect(page.getByText(draftVoucher)).toHaveCount(0)
    await expect(page.getByText('777,777')).toHaveCount(0)
    await expect(page.getByText('7,77,777')).toHaveCount(0)
  })

  test('the CSV has approved entries only, with plain numeric amounts and no formulas', async ({ request }) => {
    const res = await request.get(`${base}/api/development-finance?lang=en&year=${yearId}`)
    expect(res.status()).toBe(200)
    expect(res.headers()['content-type']).toContain('text/csv')
    expect(res.headers()['content-disposition']).toContain(`nirna-finance-${yearId}-en.csv`)
    const text = await res.text()
    expect(text.charCodeAt(0)).toBe(0xfeff)
    const lines = text.slice(1).trim().split('\r\n')
    expect(lines[0]).toContain('Amount (INR)')
    expect(lines).toHaveLength(1 + 5) // header + 5 approved entries (the draft is left out)
    expect(text).not.toContain(draftVoucher)
    expect(text).toContain(',150000.50')
    expect(text).toContain(',-1000.00') // the reversal, as a negative number
    expect(text).toContain(`${projectRef} School tank ${run}`)
    // A payee starting with "=" is written as text, never as a spreadsheet formula.
    expect(text).not.toMatch(/(^|,)"?=HYPERLINK/m)
  })

  test('the project page shows its approved spending and links to the finances', async ({ page }) => {
    await page.goto(`${base}/en/development/projects/${projectRef}`)
    await expect(page.getByRole('heading', { level: 1, name: new RegExp(`School tank ${run}`) })).toBeVisible({ timeout: 60_000 })
    await expect(page.getByText('Approved spending')).toBeVisible()
    await expect(page.getByText('₹40,000').first()).toBeVisible()
    await expect(page.locator(`a[href="/en/development/finance"]`).first()).toBeVisible()
  })

  test('Kannada page', async ({ page }) => {
    await page.goto(`${base}/kn/development/finance?year=${yearId}`)
    await expect(page.getByRole('heading', { level: 1, name: 'ಪಂಚಾಯಿತಿ ಹಣಕಾಸು' })).toBeVisible({ timeout: 60_000 })
    await expect(page.getByText(`15ನೇ ಹಣಕಾಸು ಆಯೋಗ ${run}`).first()).toBeVisible()
    await expect(page.getByRole('link', { name: 'CSV ಆಗಿ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ' })).toHaveAttribute('href', `/api/development-finance?lang=kn&year=${yearId}`)
  })

  test('on a phone the page fits the screen (wide tables scroll inside their box)', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'phone layout only')
    await page.goto(`${base}/en/development/finance?year=${yearId}`)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 60_000 })
    const width = await page.evaluate(() => document.documentElement.scrollWidth)
    expect(width).toBeLessThanOrEqual((page.viewportSize()?.width ?? 0) + 1)
  })
})
