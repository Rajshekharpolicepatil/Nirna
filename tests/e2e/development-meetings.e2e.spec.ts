import { expect, test } from '@playwright/test'
import { getPayload, type Payload } from 'payload'

import { projectReference } from '../../src/lib/development/projects.js'
import config from '../../src/payload.config.js'
import { fillDevelopmentTexts } from '../helpers/developmentTexts.js'

/**
 * Phase 3, Stage 3.4 — Gram Sabha pages in the browser (desktop and mobile), on the LOCAL test
 * server and database. Test records only, removed afterwards.
 */
const base = process.env.E2E_BASE_URL || 'http://localhost:3100'
const run = `me${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
let payload: Payload
const made = { users: [] as number[], meetings: [] as number[], resolutions: [] as number[], projects: [] as number[] }
const slugs = { upcoming: '', held: '', pending: '', draft: '' }
let projectRef = ''

const rich = (text: string) => ({
  root: { type: 'root', format: '', indent: 0, version: 1, direction: 'ltr', children: [{ type: 'paragraph', format: '', indent: 0, version: 1, direction: 'ltr', textFormat: 0, children: [{ type: 'text', text, format: 0, style: '', mode: 'normal', detail: 0, version: 1 }] }] },
})
const days = (n: number) => new Date(Date.now() + n * 24 * 3600_000).toISOString()

test.describe('Gram Sabha and meetings', () => {
  test.describe.configure({ mode: 'serial', timeout: 240_000 })

  test.beforeAll(async () => {
    payload = await getPayload({ config })
    await fillDevelopmentTexts(payload)
    const boss = await payload.create({
      collection: 'users',
      data: { email: `me-boss-${run}@test.local`, password: 'Kadamba-row-3391-Pz', name: 'Meetings Boss', role: 'super-admin', accountStatus: 'active' } as never,
    })
    made.users.push(boss.id)
    const asBoss = { overrideAccess: true, user: { ...boss, collection: 'users' } as never }
    const p = await payload.create({ collection: 'development-projects', locale: 'en', data: { title: `Ward 2 tank ${run}`, category: 'water', _status: 'published' } as never, overrideAccess: true })
    made.projects.push(p.id)
    projectRef = projectReference(p.id, p.createdAt)

    const add = async (title: string, data: Record<string, unknown>, publish = true) => {
      const m = await payload.create({
        collection: 'meetings',
        locale: 'en',
        draft: true,
        data: { title, type: 'gram_sabha', startsAt: days(7), venue: 'Panchayat hall', agenda: rich(`Agenda for ${title}`), ...data } as never,
        ...asBoss,
      })
      made.meetings.push(m.id)
      // Kannada title too (the admin's default language).
      await payload.update({ collection: 'meetings', id: m.id, locale: 'kn', draft: true, data: { title: `ಗ್ರಾಮ ಸಭೆ ${title}`, venue: 'ಪಂಚಾಯಿತಿ ಸಭಾಂಗಣ' } as never, ...asBoss })
      if (publish) await payload.update({ collection: 'meetings', id: m.id, locale: 'en', data: { _status: 'published' } as never, ...asBoss })
      return m
    }
    slugs.upcoming = (await add(`December Sabha ${run}`, {})).slug
    slugs.draft = (await add(`Secret draft ${run}`, {}, false)).slug
    const held = await add(`August Sabha ${run}`, { startsAt: days(-30), type: 'ward_sabha', ward: '2' })
    await payload.update({
      collection: 'meetings',
      id: held.id,
      locale: 'en',
      data: { status: 'held', attendeesCount: 140, quorumRequired: 100, membersPresent: 9, membersTotal: 11, minutes: rich(`Minutes ${run}: tank to be repaired`), minutesStatus: 'draft' } as never,
      ...asBoss,
    })
    const r = await payload.create({
      collection: 'meeting-resolutions',
      locale: 'en',
      data: { meeting: held.id, number: '4/2026-27', title: `Repair the Ward 2 tank ${run}`, decision: 'passed', relatedProjects: [p.id] } as never,
      ...asBoss,
    })
    made.resolutions.push(r.id)
    await payload.update({ collection: 'meetings', id: held.id, locale: 'en', data: { minutesStatus: 'approved' } as never, ...asBoss })
    slugs.held = held.slug
    const pending = await add(`July Sabha ${run}`, { startsAt: days(-60) })
    await payload.update({ collection: 'meetings', id: pending.id, locale: 'en', data: { status: 'held', minutes: rich(`Unapproved minutes ${run}`), minutesStatus: 'draft' } as never, ...asBoss })
    slugs.pending = pending.slug
  })

  test.afterAll(async () => {
    for (const id of made.meetings) await payload.delete({ collection: 'notifications', where: { dedupeKey: { like: `meeting:${id}:` } }, overrideAccess: true }).catch(() => undefined)
    for (const id of made.resolutions) await payload.delete({ collection: 'meeting-resolutions', id, overrideAccess: true }).catch(() => undefined)
    for (const id of made.meetings) await payload.delete({ collection: 'meetings', id, overrideAccess: true }).catch(() => undefined)
    for (const id of made.projects) await payload.delete({ collection: 'development-projects', id, overrideAccess: true }).catch(() => undefined)
    for (const id of made.users) await payload.delete({ collection: 'users', id, overrideAccess: true }).catch(() => undefined)
  })

  test('the list shows upcoming and past published meetings, never drafts, with a filter', async ({ page }) => {
    await page.goto(`${base}/en/gram-sabha`)
    await expect(page.getByRole('heading', { level: 1, name: 'Gram Sabha and meetings' })).toBeVisible({ timeout: 60_000 })
    await expect(page.locator('section[aria-labelledby="upcoming"]')).toContainText(`December Sabha ${run}`)
    await expect(page.locator('section[aria-labelledby="past"]')).toContainText(`August Sabha ${run}`)
    await expect(page.getByText(`Secret draft ${run}`)).toHaveCount(0)
    await page.getByLabel('Kind of meeting').selectOption('ward_sabha')
    await page.getByRole('button', { name: 'Show', exact: true }).click()
    await expect(page).toHaveURL(/type=ward_sabha/)
    await expect(page.getByText(`August Sabha ${run}`)).toBeVisible()
    await expect(page.getByText(`December Sabha ${run}`)).toHaveCount(0)
  })

  test('a held meeting shows attendance numbers, approved minutes and resolutions linked to projects', async ({ page }) => {
    await page.goto(`${base}/en/gram-sabha/${slugs.held}`)
    await expect(page.getByRole('heading', { level: 1, name: `August Sabha ${run}` })).toBeVisible({ timeout: 60_000 })
    await expect(page.getByText(`Agenda for August Sabha ${run}`)).toBeVisible()
    await expect(page.getByText(`Minutes ${run}: tank to be repaired`)).toBeVisible()
    const attendance = page.locator('section[aria-labelledby="attendance"]')
    await expect(attendance).toContainText('140')
    await expect(attendance).toContainText('Quorum reached')
    await expect(attendance).toContainText('9 of 11 Panchayat members present')
    const resolution = page.locator('section[aria-labelledby="resolutions"]')
    await expect(resolution).toContainText(`Repair the Ward 2 tank ${run}`)
    await expect(resolution).toContainText('Passed')
    await expect(resolution.getByRole('link', { name: `Ward 2 tank ${run}` })).toHaveAttribute('href', `/en/development/projects/${projectRef}`)
  })

  test('unapproved minutes are never shown; a draft meeting is not found', async ({ page }) => {
    await page.goto(`${base}/en/gram-sabha/${slugs.pending}`)
    await expect(page.getByRole('heading', { level: 1, name: `July Sabha ${run}` })).toBeVisible({ timeout: 60_000 })
    await expect(page.getByText('The minutes will appear here once they are approved.')).toBeVisible()
    await expect(page.getByText(`Unapproved minutes ${run}`)).toHaveCount(0)
    const res = await page.goto(`${base}/en/gram-sabha/${slugs.draft}`)
    expect(res?.status()).toBe(404)
  })

  test('the project page lists the meeting decisions about it', async ({ page }) => {
    await page.goto(`${base}/en/development/projects/${projectRef}`)
    const section = page.locator('section[aria-labelledby="meeting-decisions"]')
    await expect(section).toContainText(`Repair the Ward 2 tank ${run}`, { timeout: 60_000 })
    await expect(section.getByRole('link')).toHaveAttribute('href', `/en/gram-sabha/${slugs.held}`)
  })

  test('Kannada pages', async ({ page }) => {
    await page.goto(`${base}/kn/gram-sabha`)
    await expect(page.getByRole('heading', { level: 1, name: 'ಗ್ರಾಮ ಸಭೆ ಮತ್ತು ಸಭೆಗಳು' })).toBeVisible({ timeout: 60_000 })
    await expect(page.getByText(`ಗ್ರಾಮ ಸಭೆ December Sabha ${run}`)).toBeVisible()
    await page.goto(`${base}/kn/gram-sabha/${slugs.held}`)
    await expect(page.getByText('ಕೋರಂ ಪೂರ್ಣಗೊಂಡಿದೆ')).toBeVisible({ timeout: 60_000 })
  })

  test('on a phone the pages fit the screen', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'phone layout only')
    for (const path of ['/en/gram-sabha', `/en/gram-sabha/${slugs.held}`]) {
      await page.goto(`${base}${path}`)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 60_000 })
      const width = await page.evaluate(() => document.documentElement.scrollWidth)
      expect(width, path).toBeLessThanOrEqual((page.viewportSize()?.width ?? 0) + 1)
    }
  })
})
