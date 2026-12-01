import { expect, test } from '@playwright/test'
import { getPayload } from 'payload'

import config from '../../src/payload.config.js'

/**
 * Phase 3, Stage 3.0 — in the browser (desktop and mobile), on the LOCAL test server and database:
 * B4 every header and footer link opens a page (no "not found"), and B2 the village map never
 * covers the sticky header.
 */
const base = process.env.E2E_BASE_URL || 'http://localhost:3100'

test.describe('Stage 3.0 fixes', () => {
  test.describe.configure({ timeout: 180_000 })

  for (const locale of ['en', 'kn'] as const) {
    test(`every header and footer link opens a page (${locale})`, async ({ page, request }) => {
      await page.goto(`${base}/${locale}`)
      const hrefs = await page
        .locator('header a[href^="/"], footer a[href^="/"]')
        .evaluateAll((links) => [...new Set(links.map((a) => a.getAttribute('href')!))])
      expect(hrefs.length).toBeGreaterThan(5)
      for (const href of hrefs) {
        const res = await request.get(`${base}${href}`)
        expect(res.status(), href).toBeLessThan(400)
      }
      // Pages that do not exist yet are not offered at all (until their CMS page is published).
      for (const missing of ['contact', 'privacy', 'terms', 'disclaimer']) expect(hrefs, missing).not.toContain(`/${locale}/${missing}`)
    })
  }

  test('old menu addresses lead to the right pages', async ({ page }) => {
    // December 2026: Services is the resident-services page (no longer a redirect to Places), and
    // "Complaints" leads there.
    const services = await page.goto(`${base}/en/services`)
    expect(services?.status()).toBe(200)
    await expect(page).toHaveURL(/\/en\/services$/, { timeout: 60_000 })
    await page.goto(`${base}/kn/complaints`)
    await expect(page).toHaveURL(/\/kn\/services$/, { timeout: 60_000 })
    const dev = await page.goto(`${base}/en/development`)
    expect(dev?.status()).toBe(200)
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Village Development')
  })

  test('the sticky header stays above the village map while scrolling', async ({ page }) => {
    await page.goto(`${base}/en/map`)
    const map = page.locator('.leaflet-container').first()
    await expect(map).toBeVisible({ timeout: 60_000 })
    const header = page.locator('header').first()
    const headerBox = (await header.boundingBox())!
    // Scroll so the map's top edge sits under the sticky header.
    const mapTop = await map.evaluate((el) => el.getBoundingClientRect().top + window.scrollY)
    await page.evaluate((y) => window.scrollTo(0, y), mapTop - headerBox.height / 2)
    await page.waitForTimeout(300)
    const box = (await header.boundingBox())!
    const mapBox = (await map.boundingBox())!
    // A point that is inside both the header and the map: what is drawn on top there?
    const x = Math.max(box.x, mapBox.x) + 40
    const y = Math.max(box.y, mapBox.y) + 2
    expect(y).toBeLessThan(box.y + box.height)
    const onTop = await page.evaluate(([px, py]) => {
      const el = document.elementFromPoint(px, py)
      return Boolean(el?.closest('header'))
    }, [x, y])
    expect(onTop).toBe(true)
  })
})

test.afterAll(async () => {
  // Nothing created here; the Development page comes from the seed (`pnpm seed:local`).
  await getPayload({ config }).catch(() => undefined)
})
