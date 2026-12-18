import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { announcementTexts, getAnnouncement } from '@/components/development/announcements'
import { RichText } from '@/components/RichText'
import { Container } from '@/components/shared/Container'
import { PageBanner } from '@/components/shared/PageBanner'
import { ShareBar } from '@/components/shared/ShareBar'
import { shareTexts } from '@/components/shared/shareLabels'
import { isLocale } from '@/i18n/config'
import { getDictionary } from '@/i18n/getDictionary'
import { announcementPath, announcementsPath, formatAnnouncementTime, hasExpired } from '@/lib/development/announcements'
import { titledLocalesOf } from '@/seo/availability'
import { routeMeta } from '@/seo/metadata'
import { absoluteUrl } from '@/utilities/siteUrl'

type RichValue = Parameters<typeof RichText>[0]['data']

export async function generateMetadata({ params }: PageProps<'/[locale]/announcements/[slug]'>): Promise<Metadata> {
  const { locale, slug } = await params
  if (!isLocale(locale)) return {}
  const a = await getAnnouncement(slug, locale)
  if (!a) return {}
  const available = await titledLocalesOf('announcements', a.id)
  return routeMeta({
    locale,
    pathFor: (l) => announcementPath(l, slug),
    title: a.title,
    description: a.summary,
    availableLocales: available,
    // An expired notice stays readable for the record, but should not be found as current news.
    noindex: !available.includes(locale) || hasExpired(a),
  })
}

/**
 * One announcement (Phase 3, Stage 3.5): visible once its time has come; after it expires it stays
 * here for the record, clearly marked as expired.
 */
export default async function AnnouncementPage({ params }: PageProps<'/[locale]/announcements/[slug]'>) {
  const { locale, slug } = await params
  if (!isLocale(locale)) notFound()
  const [a, texts, share] = await Promise.all([getAnnouncement(slug, locale), announcementTexts(locale), shareTexts(locale)])
  if (!a) notFound()
  const l = texts.list ?? {}
  const d = texts.detail ?? {}
  const b = texts.banner ?? {}
  const categories = (texts.categories ?? {}) as Record<string, string | null | undefined>
  const t = getDictionary(locale)
  const expired = hasExpired(a)
  const emergency = a.category === 'emergency'
  const categoryLabel = categories[a.category.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase())] || a.category

  const facts: [string | null | undefined, string | null][] = [
    [d.categoryLabel, categoryLabel],
    [d.publishedLabel, a.liveFrom ? formatAnnouncementTime(a.liveFrom, locale) : null],
    [d.expiresLabel, a.expiresAt ? formatAnnouncementTime(a.expiresAt, locale) : null],
  ]

  return (
    <>
      <PageBanner title={a.title} subtitle={a.summary} locale={locale} t={t} crumbs={[{ label: l.heading ?? '', href: announcementsPath(locale) }, { label: a.title }]} />
      <Container className="grid gap-8 py-8 sm:py-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-6">
          {expired && <p className="rounded-xl bg-surface-muted p-4 text-sm text-ink-muted">{d.expiredNotice}</p>}
          {emergency && !expired && (
            <p className="rounded-xl bg-danger p-4 text-sm font-semibold text-white" role="note">
              {b.emergencyLabel} — {a.issuedByRole === 'staff' ? b.issuedByStaff : b.issuedBySuperAdmin}
            </p>
          )}
          {a.body && <RichText data={a.body as RichValue} locale={locale} enableGutter={false} />}
        </div>
        <aside className="flex flex-col gap-5">
          <dl className="grid gap-3 rounded-2xl bg-surface p-5 text-sm shadow-(--shadow-card)">
            {facts
              .filter(([, value]) => value)
              .map(([label, value]) => (
                <div key={label ?? ''}>
                  <dt className="text-xs font-semibold text-ink-muted">{label}</dt>
                  <dd className="text-ink">{value}</dd>
                </div>
              ))}
          </dl>
          <ShareBar
            url={absoluteUrl(announcementPath(locale, slug))}
            title={a.title}
            detail={a.liveFrom ? formatAnnouncementTime(a.liveFrom, locale) : null}
            siteName={share.siteName}
            labels={share.labels}
          />
          <Link href={announcementsPath(locale)} className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
            ← {d.backToList}
          </Link>
        </aside>
      </Container>
    </>
  )
}
