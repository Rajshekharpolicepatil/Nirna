/**
 * Takes the two app screenshots Chrome shows in its install dialog (manifest `screenshots`):
 * public/screenshots/mobile.png (390×844, narrow) and desktop.png (1280×800, wide), of the
 * Kannada home page. Only opens public pages. Run again after a big design change:
 *   node scripts/capture-pwa-screenshots.mjs https://nirna.vercel.app
 */
import { mkdir } from 'node:fs/promises'
import { chromium } from '@playwright/test'

const base = (process.argv[2] || 'http://localhost:3000').replace(/\/$/, '')
const out = (name) => new URL(`../public/screenshots/${name}`, import.meta.url).pathname
await mkdir(out(''), { recursive: true })

const browser = await chromium.launch()
for (const [name, viewport, isMobile] of [
  ['mobile.png', { width: 390, height: 844 }, true],
  ['desktop.png', { width: 1280, height: 800 }, false],
]) {
  const page = await browser.newPage({ viewport, isMobile, hasTouch: isMobile, deviceScaleFactor: 1 })
  await page.goto(`${base}/kn`, { waitUntil: 'networkidle' })
  // No popup or update message in the picture.
  await page.addStyleTag({ content: '[data-pwa-install],[role="status"]{display:none!important}' })
  await page.screenshot({ path: out(name) })
  await page.close()
}
await browser.close()
console.log(`screenshots written to public/screenshots (from ${base})`)
