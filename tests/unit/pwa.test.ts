import { describe, expect, it } from 'vitest'

import { buildManifest, shortcutsFrom } from '@/pwa/manifest'
import { offlinePageHtml } from '@/pwa/offlinePage'
import {
  EARLY_CAPTURE_SCRIPT,
  isInAppBrowser,
  isIosSafari,
  isSnoozed,
  promptMode,
  promptSettingsFrom,
  type PromptState,
} from '@/pwa/rules'

const UA = {
  chromeAndroid:
    'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  iphoneSafari:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  ipadSafari:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
  iphoneChrome:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1',
  iphoneInstagram:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 350.0.0.0 (iPhone15,2; iOS 18_1; en_IN)',
  iphoneFacebook:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/480.0.0.0] Safari/604.1',
  androidLinkedIn:
    'Mozilla/5.0 (Linux; Android 14; Pixel 7 Build/AP2A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36 LinkedInApp',
  macSafari:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
}

const DAY = 24 * 60 * 60 * 1000
const NOW = Date.UTC(2026, 11, 15)

const state = (over: Partial<PromptState> = {}): PromptState => ({
  settings: { enabled: true, minPages: 2, snoozeDays: 30 },
  installed: false,
  snoozed: false,
  pages: 2,
  hasInstallEvent: true,
  userAgent: UA.chromeAndroid,
  maxTouchPoints: 5,
  ...over,
})

describe('install popup: when it shows', () => {
  it('shows the Install button where the browser offers installing', () => {
    expect(promptMode(state())).toBe('install')
  })

  it('shows the Add to Home Screen steps on iPhone and iPad Safari', () => {
    const ios = { hasInstallEvent: false }
    expect(promptMode(state({ ...ios, userAgent: UA.iphoneSafari }))).toBe('ios')
    expect(promptMode(state({ ...ios, userAgent: UA.ipadSafari, maxTouchPoints: 5 }))).toBe('ios')
  })

  it('waits for the minimum page of the visit', () => {
    expect(promptMode(state({ pages: 1 }))).toBeNull()
    expect(promptMode(state({ pages: 3, settings: { enabled: true, minPages: 4, snoozeDays: 30 } }))).toBeNull()
    expect(promptMode(state({ pages: 1, settings: { enabled: true, minPages: 1, snoozeDays: 30 } }))).toBe('install')
  })

  it('never shows inside the installed app, while snoozed or when switched off', () => {
    expect(promptMode(state({ installed: true }))).toBeNull()
    expect(promptMode(state({ snoozed: true }))).toBeNull()
    expect(promptMode(state({ settings: { enabled: false, minPages: 2, snoozeDays: 30 } }))).toBeNull()
  })

  it('shows nothing where the site cannot be installed', () => {
    const noEvent = { hasInstallEvent: false }
    expect(promptMode(state({ ...noEvent, userAgent: UA.chromeAndroid }))).toBeNull()
    expect(promptMode(state({ ...noEvent, userAgent: UA.iphoneChrome }))).toBeNull()
    // A Mac (no touch screen) is not an iPad.
    expect(promptMode(state({ ...noEvent, userAgent: UA.macSafari, maxTouchPoints: 0 }))).toBeNull()
  })

  it('skips in-app browsers (Instagram, Facebook, LinkedIn)', () => {
    for (const ua of [UA.iphoneInstagram, UA.iphoneFacebook, UA.androidLinkedIn]) {
      expect(isInAppBrowser(ua)).toBe(true)
      expect(promptMode(state({ userAgent: ua, hasInstallEvent: false }))).toBeNull()
      expect(promptMode(state({ userAgent: ua, hasInstallEvent: true }))).toBeNull()
    }
    expect(isIosSafari(UA.iphoneFacebook, 5)).toBe(false)
    expect(isInAppBrowser(UA.chromeAndroid)).toBe(false)
  })
})

describe('install popup: snooze', () => {
  it('stays hidden for the set days after "Not now", then comes back', () => {
    expect(isSnoozed(NOW - 29 * DAY, NOW, 30)).toBe(true)
    expect(isSnoozed(NOW - 31 * DAY, NOW, 30)).toBe(false)
    expect(isSnoozed(NOW - 8 * DAY, NOW, 7)).toBe(false)
  })

  it('ignores a missing, broken or future time', () => {
    expect(isSnoozed(null, NOW, 30)).toBe(false)
    expect(isSnoozed(Number.NaN, NOW, 30)).toBe(false)
    expect(isSnoozed(NOW + DAY, NOW, 30)).toBe(false)
  })
})

describe('install popup: settings', () => {
  it('uses Site Settings, with safe defaults and limits', () => {
    expect(promptSettingsFrom({ enabled: true, minPages: 3, snoozeDays: 14 })).toEqual({ enabled: true, minPages: 3, snoozeDays: 14 })
    expect(promptSettingsFrom(null)).toEqual({ enabled: true, minPages: 2, snoozeDays: 30 })
    expect(promptSettingsFrom({ minPages: 0, snoozeDays: 9999 })).toEqual({ enabled: true, minPages: 1, snoozeDays: 365 })
    expect(promptSettingsFrom({ enabled: false }).enabled).toBe(false)
  })

  it('the env off switch wins over the CMS', () => {
    expect(promptSettingsFrom({ enabled: true }, true).enabled).toBe(false)
  })

  it('the early script keeps the install event for later', () => {
    expect(EARLY_CAPTURE_SCRIPT).toContain('beforeinstallprompt')
    expect(EARLY_CAPTURE_SCRIPT).toContain('preventDefault()')
  })
})

describe('manifest', () => {
  const navItems = [
    { href: '/en', label: 'Home' },
    { href: '/en/news', label: 'Village Updates' },
    { href: '/en/places', label: 'Places', children: [{ href: '/en/places/temples', label: 'Temples' }] },
    { href: 'https://example.com', label: 'Outside', newTab: true },
    { href: '/en/services', label: 'Services' },
    { href: '/en/news', label: 'Village Updates again' },
  ]

  it('builds one app for both languages that opens in the visitor’s language', () => {
    const en = buildManifest({ locale: 'en', siteName: 'Nirna Village', appName: 'Nirna', navItems })
    const kn = buildManifest({ locale: 'kn', siteName: 'ನಿರ್ಣಾ ಗ್ರಾಮ', appName: 'ನಿರ್ಣಾ', navItems: [] })
    expect(en.id).toBe(kn.id)
    expect(en.start_url).toBe('/en')
    expect(kn.start_url).toBe('/kn')
    expect(en.short_name).toBe('Nirna')
    expect(en.display).toBe('standalone')
    expect(en.icons?.map((i) => `${i.sizes} ${i.purpose}`)).toEqual(['192x192 any', '512x512 any', '192x192 maskable', '512x512 maskable'])
    expect(en.screenshots?.map((s) => s.form_factor)).toEqual(['narrow', 'wide'])
  })

  it('makes shortcuts from header menu links on this site, without home or duplicates', () => {
    expect(shortcutsFrom(navItems, 'en')?.map((s) => s.url)).toEqual(['/en/news', '/en/places/temples', '/en/services'])
  })
})

describe('offline page', () => {
  it('shows both languages, Kannada first, and escapes CMS text', () => {
    const html = offlinePageHtml('Nirna <Village>', [
      { lang: 'kn', heading: 'ಇಂಟರ್ನೆಟ್ ಸಂಪರ್ಕವಿಲ್ಲ', text: 'ಮತ್ತೆ ಬನ್ನಿ', retry: 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ' },
      { lang: 'en', heading: 'No <b>internet</b>', text: '', retry: 'Try again' },
    ])
    expect(html.indexOf('ಇಂಟರ್ನೆಟ್')).toBeLessThan(html.indexOf('No &lt;b&gt;internet'))
    expect(html).not.toContain('<b>internet')
    expect(html).toContain('<title>Nirna &lt;Village&gt;</title>')
    expect(html).toContain("addEventListener('online'")
    expect(html).not.toMatch(/<link|src="http/)
  })
})
