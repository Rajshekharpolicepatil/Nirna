import 'server-only'

import type { Locale } from '@/i18n/config'
import { getSiteSettings } from '@/utilities/queries'
import { getSiteChrome } from '@/utilities/siteChrome'

import { buildManifest } from './manifest'

/** `/{locale}/manifest.webmanifest` (and `/manifest.webmanifest`, in Kannada). */
export async function manifestResponse(locale: Locale): Promise<Response> {
  const [settings, chrome] = await Promise.all([getSiteSettings(locale), getSiteChrome(locale)])
  const manifest = buildManifest({
    locale,
    siteName: settings.siteName,
    appName: settings.installApp?.appName,
    description: settings.siteDescription,
    navItems: chrome.navItems,
  })
  return new Response(JSON.stringify(manifest), {
    headers: {
      'Content-Type': 'application/manifest+json; charset=utf-8',
      'Cache-Control': 'public, max-age=0, must-revalidate',
    },
  })
}
