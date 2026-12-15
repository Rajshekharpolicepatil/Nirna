import { locales } from '@/i18n/config'
import { offlinePageHtml } from '@/pwa/offlinePage'
import { getSiteSettings } from '@/utilities/queries'

/** `/offline.html`: saved by the service worker (public/sw.js) and shown when there's no internet. */
export const dynamic = 'force-static'
export const revalidate = 3600

export async function GET() {
  const all = await Promise.all(locales.map(async (locale) => ({ locale, s: await getSiteSettings(locale) })))
  const html = offlinePageHtml(
    all[0]?.s.siteName ?? '',
    all.map(({ locale, s }) => ({
      lang: locale,
      heading: s.installApp?.offlineHeading ?? '',
      text: s.installApp?.offlineText ?? '',
      retry: s.installApp?.offlineRetry ?? '',
    })),
  )
  return new Response(html, {
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=0, must-revalidate' },
  })
}
