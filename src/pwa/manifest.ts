import type { MetadataRoute } from 'next'

import type { NavItem } from '@/components/layout/navItems'
import { localeTags, type Locale } from '@/i18n/config'

/** Page background (--color-page) and the browser bar / splash colour (--color-primary). */
export const APP_BACKGROUND = '#fbfaf6'
export const APP_THEME = '#1f5130'

/** One app for both languages: installing from /en opens in English, from /kn in Kannada. */
export const APP_ID = '/'

const MAX_SHORTCUTS = 4

/** Header menu links that work as home-screen shortcuts: on this site, not the home page. */
export function shortcutsFrom(items: NavItem[], locale: Locale): MetadataRoute.Manifest['shortcuts'] {
  const home = `/${locale}`
  const flat = items.flatMap((item) => (item.children?.length ? item.children : [item]))
  const seen = new Set<string>()
  return flat
    .filter((item) => item.href.startsWith(`${home}/`) && !item.newTab && !seen.has(item.href) && seen.add(item.href))
    .slice(0, MAX_SHORTCUTS)
    .map((item) => ({
      name: item.label,
      url: item.href,
      icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
    }))
}

export type ManifestInput = {
  locale: Locale
  siteName: string
  appName?: string | null
  description?: string | null
  navItems: NavItem[]
}

/** The web app manifest for one language. Words come from Site Settings and the header menu. */
export function buildManifest({ locale, siteName, appName, description, navItems }: ManifestInput): MetadataRoute.Manifest {
  return {
    id: APP_ID,
    name: siteName,
    short_name: appName || siteName,
    description: description || undefined,
    lang: localeTags[locale],
    dir: 'ltr',
    start_url: `/${locale}`,
    scope: '/',
    display: 'standalone',
    orientation: 'any',
    background_color: APP_BACKGROUND,
    theme_color: APP_THEME,
    categories: ['government', 'news', 'lifestyle'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    // Chrome shows these in its richer install dialog (made by scripts/capture-pwa-screenshots.mjs).
    screenshots: [
      { src: '/screenshots/mobile.png', sizes: '390x844', type: 'image/png', form_factor: 'narrow', label: siteName },
      { src: '/screenshots/desktop.png', sizes: '1280x800', type: 'image/png', form_factor: 'wide', label: siteName },
    ],
    shortcuts: shortcutsFrom(navItems, locale),
  }
}
