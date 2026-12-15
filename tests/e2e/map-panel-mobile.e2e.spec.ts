import { expect, test } from '@playwright/test'
import { getPayload, type Payload } from 'payload'

import config from '../../src/payload.config.js'

/**
 * Map pages at phone widths: no page-level horizontal scrolling, and the map panel's place cards and
 * their Directions / details buttons stay inside the screen (regression: a long place name used to
 * widen the whole map panel on phones). Kannada and English; desktop checked once for comparison.
 */
const base = process.env.E2E_BASE_URL || 'http://localhost:3100'
const run = `mp${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
let payload: Payload
const made = { places: [] as number[], facilities: [] as number[] }
// Long names on purpose (a long name used to widen the panel). Test coordinates only; removed afterwards.
const LONG = {
  temple: { en: `Sri Lakshmi Venkateshwara Swamy Devasthana Test ${run}`, kn: `ಶ್ರೀ ಲಕ್ಷ್ಮೀ ವೆಂಕಟೇಶ್ವರ ಸ್ವಾಮಿ ದೇವಸ್ಥಾನ ಪರೀಕ್ಷೆ ${run}` },
  masjid: { en: `Old Jamia Masjid of the Village Test ${run}`, kn: `ಗ್ರಾಮದ ಹಳೆಯ ಜಾಮಿಯಾ ಮಸೀದಿ ಪರೀಕ್ಷೆ ${run}` },
  school: { en: `Government Higher Primary Girls School Nirna Test ${run}`, kn: `ಸರ್ಕಾರಿ ಹಿರಿಯ ಪ್ರಾಥಮಿಕ ಬಾಲಕಿಯರ ಶಾಲೆ ನಿರ್ಣಾ ಪರೀಕ್ಷೆ ${run}` },
}
const PAGES = [
  '/en/places/temples',
  '/kn/places/temples',
  '/en/education',
  '/kn/education',
  '/en/healthcare',
  '/kn/healthcare',
  '/en/facilities',
  '/kn/facilities',
  '/en/map',
  '/kn/map',
]
const WIDTHS = [320, 375, 390]

type Measure = { scrollWidth: number; viewport: number; rows: { name: string; right: number; buttonsRight: number[] }[] }

/** The element reaching furthest right that is not clipped by a parent (diagnosis in the test output). */
const widest = () => {
  const clipped = (el: Element) => {
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      const o = getComputedStyle(a).overflowX
      if (o === 'hidden' || o === 'clip' || o === 'auto' || o === 'scroll') return true
    }
    return false
  }
  let best = { right: 0, what: '' }
  for (const el of document.querySelectorAll<HTMLElement>('body *')) {
    const r = el.getBoundingClientRect()
    if (!r.width || r.right <= best.right || getComputedStyle(el).position === 'fixed' || clipped(el)) continue
    const cls = typeof el.className === 'string' ? el.className : ''
    const chain: string[] = []
    for (let a = el.parentElement; a && a !== document.body && chain.length < 4; a = a.parentElement) {
      chain.push(`${a.tagName.toLowerCase()}${a.getAttribute('aria-label') ? `[${a.getAttribute('aria-label')}]` : ''}.${String(typeof a.className === 'string' ? a.className : '').split(' ').slice(0, 3).join('.')}(${Math.round(a.getBoundingClientRect().width)})`)
    }
    best = { right: Math.round(r.right), what: `${el.tagName.toLowerCase()}[${el.getAttribute('aria-label') ?? ''}].${cls.split(' ').slice(0, 5).join('.')} "${(el.textContent ?? '').trim().slice(0, 30)}" in ${chain.join(' < ')}` }
  }
  return best
}

const measure = () =>
  ({
    scrollWidth: document.documentElement.scrollWidth,
    viewport: document.documentElement.clientWidth,
    rows: [...document.querySelectorAll<HTMLLIElement>('section li.rounded-xl.border, #village-map-panel ~ * li, main li:has(> button.min-w-0)')].map((li) => ({
      name: (li.querySelector('button')?.textContent ?? '').trim().slice(0, 40),
      right: Math.round(li.getBoundingClientRect().right),
      buttonsRight: [...li.querySelectorAll('a')].map((a) => Math.round(a.getBoundingClientRect().right)),
    })),
  }) satisfies Measure

test.describe('Map pages on phones', () => {
  // Serial (shared fixtures); soft checks so every page and width is reported in one run.
  test.describe.configure({ mode: 'serial', timeout: 300_000 })
  test.skip(({ isMobile }) => isMobile, 'widths are set explicitly in the desktop project')

  test.beforeAll(async () => {
    payload = await getPayload({ config })
    const add = async (collection: 'places' | 'facilities', key: keyof typeof LONG, category: string, coords: { latitude: number; longitude: number }) => {
      const doc = await payload.create({
        collection,
        locale: 'en',
        data: { name: LONG[key].en, slug: `${key}-${run}`, category, ...coords, coordinatesVerified: true, _status: 'published' } as never,
      })
      await payload.update({ collection, id: doc.id, locale: 'kn', data: { name: LONG[key].kn } as never })
      made[collection].push(doc.id)
    }
    await add('places', 'temple', 'temple', { latitude: 17.7011, longitude: 77.3011 })
    await add('places', 'masjid', 'masjid', { latitude: 17.7021, longitude: 77.3021 })
    await add('facilities', 'school', 'government-school', { latitude: 17.7031, longitude: 77.3031 })
  })

  test.afterAll(async () => {
    for (const id of made.places) await payload.delete({ collection: 'places', id }).catch(() => undefined)
    for (const id of made.facilities) await payload.delete({ collection: 'facilities', id }).catch(() => undefined)
  })

  for (const width of WIDTHS) {
    test(`no horizontal overflow at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 })
      for (const path of PAGES) {
        await page.goto(`${base}${path}`)
        await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible({ timeout: 60_000 })
        // The map is loaded in the browser; give its list and markers time to appear.
        await page.waitForLoadState('networkidle').catch(() => undefined)
        const m = await page.evaluate(measure)
        const w = m.scrollWidth > m.viewport ? await page.evaluate(widest) : null
        console.log(`${width}px ${path}: page ${m.scrollWidth}/${m.viewport}; rows ${m.rows.map((r) => `${r.name.slice(0, 18)}→${r.right}`).join(', ') || '(none)'}${w ? `; widest ${w.what} → ${w.right}` : ''}`)
        expect.soft(m.scrollWidth, `${path} page width at ${width}px`).toBeLessThanOrEqual(m.viewport)
        for (const r of m.rows) {
          expect.soft(r.right, `${path} card "${r.name}" at ${width}px`).toBeLessThanOrEqual(m.viewport)
          for (const b of r.buttonsRight) expect.soft(b, `${path} button of "${r.name}" at ${width}px`).toBeLessThanOrEqual(m.viewport)
        }
      }
    })
  }

  test('desktop layout is unchanged: map and list side by side, header spacing as before', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    for (const path of ['/en/places/temples', '/en/map']) {
      await page.goto(`${base}${path}`)
      await page.waitForLoadState('networkidle').catch(() => undefined)
      const layout = await page.evaluate(() => {
        const grid = [...document.querySelectorAll<HTMLElement>('main .grid')].find((g) => g.querySelector('.leaflet-container'))
        const header = document.querySelector<HTMLElement>('header > div')
        return {
          columns: grid ? getComputedStyle(grid).gridTemplateColumns.split(' ').length : 0,
          headerGap: header ? getComputedStyle(header).columnGap : '',
          width: document.documentElement.scrollWidth,
        }
      })
      expect(layout.columns, `${path}: map and list side by side`).toBe(2)
      expect(layout.headerGap, 'header spacing from 640px up').toBe('12px')
      expect(layout.width).toBeLessThanOrEqual(1280)
    }
  })

  test('a Directions link in the map list can be clicked at 320px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 })
    await page.goto(`${base}/en/places/temples`)
    await page.waitForLoadState('networkidle').catch(() => undefined)
    const directions = page.locator('section li.rounded-xl.border a[aria-label^="Get Directions"]').first()
    test.skip((await directions.count()) === 0, 'no mapped places in the local data')
    await expect(directions).toBeVisible()
    await directions.click({ trial: true }) // clickable (not covered, inside the screen); does not open Maps
  })
})
