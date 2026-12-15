import { expect, test } from '@playwright/test'

/**
 * Installable app (src/pwa): the manifest, service worker and offline page are served with the
 * right headers, and the "Get the app" popup follows its rules in a real browser. Read-only:
 * the words come from the seed (global setup).
 */
test.describe('Installable app', () => {
  test('manifests: one per language, same app', async ({ request }) => {
    for (const [path, start] of [
      ['/manifest.webmanifest', '/kn'],
      ['/kn/manifest.webmanifest', '/kn'],
      ['/en/manifest.webmanifest', '/en'],
    ] as const) {
      const res = await request.get(path, { maxRedirects: 0 })
      expect(res.status(), path).toBe(200)
      expect(res.headers()['content-type']).toContain('application/manifest+json')
      const manifest = await res.json()
      expect(manifest.id).toBe('/')
      expect(manifest.start_url).toBe(start)
      expect(manifest.display).toBe('standalone')
      expect(manifest.short_name).toBeTruthy()
      expect(manifest.icons).toHaveLength(4)
      expect(manifest.screenshots.map((s: { form_factor: string }) => s.form_factor)).toEqual(['narrow', 'wide'])
    }
  })

  test('service worker: never cached, may control the whole site', async ({ request }) => {
    const res = await request.get('/sw.js', { maxRedirects: 0 })
    expect(res.status()).toBe(200)
    const headers = res.headers()
    expect(headers['cache-control']).toContain('no-cache')
    expect(headers['cache-control']).toContain('no-store')
    expect(headers['content-type']).toContain('javascript')
    expect(headers['service-worker-allowed']).toBe('/')
    expect(await res.text()).toContain("addEventListener('fetch'")
  })

  test('offline page and icons are served', async ({ request }) => {
    const offline = await request.get('/offline.html', { maxRedirects: 0 })
    expect(offline.status()).toBe(200)
    expect(offline.headers()['content-type']).toContain('text/html')
    const html = await offline.text()
    expect(html).toContain('lang="kn"')
    expect(html).toContain('lang="en"')
    for (const icon of ['/icons/icon-192.png', '/icons/maskable-512.png', '/apple-touch-icon.png', '/screenshots/mobile.png', '/screenshots/desktop.png']) {
      expect((await request.get(icon)).status(), icon).toBe(200)
    }
  })

  test('pages link their language’s manifest and the iPhone settings', async ({ page }) => {
    await page.goto('/en')
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', '/en/manifest.webmanifest')
    await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute('content', /.+/)
    await expect(page.locator('meta[name="viewport"]')).toHaveAttribute('content', /viewport-fit=cover/)
  })

  test('popup: from the 2nd page, with Install; "Not now" snoozes it', async ({ page }) => {
    // A stand-in for Chrome's install offer, fired before the page's own code runs.
    await page.addInitScript(() => {
      addEventListener('DOMContentLoaded', () => {
        const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
          prompt: async () => undefined,
          userChoice: Promise.resolve({ outcome: 'dismissed' }),
        })
        dispatchEvent(event)
      })
    })
    const card = page.locator('[data-pwa-install]')

    await page.goto('/en')
    await page.waitForTimeout(2000)
    await expect(card).toHaveCount(0) // first page of the visit

    await page.goto('/en/news')
    await expect(card).toBeVisible({ timeout: 10_000 })
    await expect(card).toHaveAttribute('data-pwa-install', 'install')
    // Shown without taking focus.
    expect(await card.evaluate((el) => el.contains(document.activeElement))).toBe(false)

    await card.getByRole('button', { name: 'Not now' }).click()
    await expect(card).toHaveCount(0)
    expect(await page.evaluate(() => localStorage.getItem('nirna_install_dismissed_at'))).toMatch(/^\d+$/)

    await page.goto('/en/places')
    await page.waitForTimeout(2000)
    await expect(card).toHaveCount(0) // snoozed
  })
})
