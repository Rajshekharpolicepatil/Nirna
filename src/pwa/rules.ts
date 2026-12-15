/**
 * When the "Get the app" popup shows, and how. Pure functions (no window access) so they can be
 * unit-tested; src/pwa/InstallPrompt.tsx feeds them the browser's state.
 */

/** Chrome / Edge / Samsung Internet's install event (not in the DOM typings yet). */
export type InstallEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

/** Browser storage keys (localStorage: snooze; sessionStorage: pages this visit). */
export const DISMISSED_KEY = 'nirna_install_dismissed_at'
export const PAGES_KEY = 'nirna_pages_viewed'
export const LAST_PAGE_KEY = 'nirna_last_page'

/** Where the inline layout script keeps an install event that fired before React was ready. */
export const EARLY_EVENT_KEY = '__nirnaInstallEvent'
export const EARLY_READY_EVENT = 'nirna:install-ready'

export type InstallMode = 'install' | 'ios'

export type PromptSettings = {
  /** Site Settings › Install as app › Show the popup (and no env off switch). */
  enabled: boolean
  /** Show from this page of a visit (1 = the first page). */
  minPages: number
  /** Days to stay hidden after "Not now", × or declining the browser's dialog. */
  snoozeDays: number
}

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * Apps' built-in browsers (Instagram, Facebook, LinkedIn, …) and Android WebViews: they can't
 * install a website, so the popup never shows there.
 */
const IN_APP =
  /FBAN|FBAV|FB_IAB|FBIOS|Instagram|LinkedInApp|\bLine\/|Snapchat|MicroMessenger|TikTok|musical_ly|Twitter|Pinterest|; wv\)/i

export const isInAppBrowser = (ua: string) => IN_APP.test(ua)

/** iPhone, iPod or iPad (iPadOS reports itself as a Mac with a touch screen). */
export const isIos = (ua: string, maxTouchPoints = 0) =>
  /iPad|iPhone|iPod/.test(ua) || (ua.includes('Macintosh') && maxTouchPoints > 1)

/**
 * Safari on iPhone or iPad: it can add to the home screen only through Share › Add to Home
 * Screen. Chrome, Firefox, Edge and the Google app on iOS, and in-app browsers, are left out.
 */
export const isIosSafari = (ua: string, maxTouchPoints = 0) =>
  isIos(ua, maxTouchPoints) && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|GSA|OPiOS|DuckDuckGo/.test(ua) && !isInAppBrowser(ua)

/** True while a "Not now" from `dismissedAt` (ms since 1970, or null) is still in force. */
export function isSnoozed(dismissedAt: number | null, now: number, snoozeDays: number): boolean {
  if (!dismissedAt || !Number.isFinite(dismissedAt) || dismissedAt > now) return false
  return now - dismissedAt < snoozeDays * DAY_MS
}

export type PromptState = {
  settings: PromptSettings
  /** Running as the installed app (display-mode: standalone, or iOS navigator.standalone). */
  installed: boolean
  snoozed: boolean
  /** Pages viewed so far this visit, this one included. */
  pages: number
  /** The browser offered an install event (Chrome, Edge, Samsung Internet). */
  hasInstallEvent: boolean
  userAgent: string
  maxTouchPoints: number
}

/** Which popup to show now, or null for none. */
export function promptMode(state: PromptState): InstallMode | null {
  const { settings, installed, snoozed, pages, hasInstallEvent, userAgent, maxTouchPoints } = state
  if (!settings.enabled || installed || snoozed) return null
  if (pages < Math.max(1, settings.minPages)) return null
  if (isInAppBrowser(userAgent)) return null
  if (hasInstallEvent) return 'install'
  if (isIosSafari(userAgent, maxTouchPoints)) return 'ios'
  return null
}

/**
 * Settings from Site Settings, with safe fallbacks; `NEXT_PUBLIC_DISABLE_INSTALL_PROMPT=true`
 * turns the popup off whatever the CMS says.
 */
export function promptSettingsFrom(
  cms: { enabled?: boolean | null; minPages?: number | null; snoozeDays?: number | null } | null | undefined,
  envOff = false,
): PromptSettings {
  const whole = (value: number | null | undefined, fallback: number, max: number) =>
    typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(1, Math.round(value))) : fallback
  return {
    enabled: !envOff && cms?.enabled !== false,
    minPages: whole(cms?.minPages, 2, 20),
    snoozeDays: whole(cms?.snoozeDays, 30, 365),
  }
}

/**
 * The inline script for the layout: keeps Chrome's install event even when it fires before
 * React is ready, and tells InstallPrompt when one arrives. Rendered only while the popup is on,
 * so turning it off leaves the browser's own install hint alone.
 */
export const EARLY_CAPTURE_SCRIPT = `addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.${EARLY_EVENT_KEY}=e;dispatchEvent(new Event('${EARLY_READY_EVENT}'))});addEventListener('appinstalled',function(){window.${EARLY_EVENT_KEY}=null})`
