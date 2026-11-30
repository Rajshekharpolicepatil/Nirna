import { after } from 'next/server'

import { getPayloadClient } from '@/auth/residentSession'
import { announcementTexts, liveAnnouncements } from '@/components/development/announcements'
import { isLocale, type Locale } from '@/i18n/config'
import { deliverDueAnnouncements } from '@/lib/announcements/deliver'

/**
 * Live announcements for the emergency banner (every page) and the homepage strip (Stage 3.5):
 * `?lang=kn|en`. Public data only (published and started, not expired). Pages are cached, so they
 * ask here, and an alert that starts or ends shows up within a minute.
 *
 * After answering, notices of announcements scheduled for a time that has now passed are sent
 * (decision D12: no paid scheduler — visits to the site trigger it, at most once a minute).
 */
export async function GET(request: Request) {
  const lang = new URL(request.url).searchParams.get('lang') ?? 'kn'
  const locale: Locale = isLocale(lang) ? lang : 'kn'
  const [live, texts] = await Promise.all([liveAnnouncements(locale, {}, 20), announcementTexts(locale)])
  after(async () => {
    try {
      await deliverDueAnnouncements(await getPayloadClient())
    } catch (error) {
      console.error('Scheduled announcement notices failed', error)
    }
  })
  const item = (a: (typeof live)[number]) => ({ title: a.title, slug: a.slug, category: a.category, summary: a.summary ?? null, liveFrom: a.liveFrom ?? null, issuedByRole: a.issuedByRole ?? null })
  return Response.json(
    {
      texts: { banner: texts.banner ?? {}, home: texts.home ?? {}, categories: texts.categories ?? {} },
      emergency: live.filter((a) => a.category === 'emergency').map(item),
      latest: live.filter((a) => a.category !== 'emergency').slice(0, 3).map(item),
    },
    { headers: { 'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=30' } },
  )
}
