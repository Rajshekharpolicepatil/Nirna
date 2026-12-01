import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'

import { MeetingStatusBadge } from '@/components/development/MeetingStatusBadge'
import { cleanMeetingFilters, meetingTexts, pastMeetings, upcomingMeetings } from '@/components/development/meetings'
import { Container } from '@/components/shared/Container'
import { PageBanner } from '@/components/shared/PageBanner'
import { fill } from '@/email/layout'
import { textKey } from '@/globals/MeetingTexts'
import { isLocale, type Locale } from '@/i18n/config'
import { getDictionary } from '@/i18n/getDictionary'
import { formatMeetingTime, MEETING_TYPES, meetingPath, meetingsPath } from '@/lib/development/meetings'
import type { Meeting, MeetingText } from '@/payload-types'
import { routeMeta } from '@/seo/metadata'

export async function generateMetadata({ params }: PageProps<'/[locale]/gram-sabha'>): Promise<Metadata> {
  const { locale } = await params
  if (!isLocale(locale)) return {}
  const l = (await meetingTexts(locale)).list
  // Type and page filters share the list's address (canonical).
  return routeMeta({ locale, pathFor: meetingsPath, title: l?.heading, description: l?.intro })
}

type Row = Pick<Meeting, 'id' | 'title' | 'slug' | 'type' | 'status' | 'startsAt' | 'venue' | 'ward'>

function MeetingCard({ m, locale, texts }: { m: Row; locale: Locale; texts: MeetingText }) {
  const types = (texts.types ?? {}) as Record<string, string | null | undefined>
  const statuses = (texts.statuses ?? {}) as Record<string, string | null | undefined>
  return (
    <li>
      <Link
        href={meetingPath(locale, m.slug)}
        className="flex h-full flex-col gap-2 rounded-2xl border border-border bg-surface p-4 shadow-(--shadow-card) transition-colors hover:border-primary/50"
      >
        <span className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-ink-muted">{types[textKey(m.type)] || m.type}</span>
          <MeetingStatusBadge status={m.status} label={statuses[m.status] || m.status} />
        </span>
        <span className="font-heading text-lg leading-snug font-bold text-ink">{m.title}</span>
        <span className="text-sm text-ink">
          <time dateTime={m.startsAt}>{formatMeetingTime(m.startsAt, locale)}</time>
        </span>
        <span className="text-sm text-ink-muted">
          {m.venue}
          {m.ward && <span className="ms-1">· {m.ward}</span>}
        </span>
      </Link>
    </li>
  )
}

/**
 * Gram Sabha and meetings (Phase 3, Stage 3.4): upcoming published meetings, then the history (10 a
 * page), with a filter by kind of meeting. A plain form and plain links (no JavaScript needed).
 */
export default async function GramSabhaPage({ params, searchParams }: PageProps<'/[locale]/gram-sabha'>) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const filters = cleanMeetingFilters(await searchParams)
  const [texts, upcoming, past] = await Promise.all([meetingTexts(locale), upcomingMeetings(locale, filters), pastMeetings(locale, filters)])
  const l = texts.list ?? {}
  const types = (texts.types ?? {}) as Record<string, string | null | undefined>
  const t = getDictionary(locale)
  const base = meetingsPath(locale)
  const href = (page: number) => {
    const q = new URLSearchParams()
    if (filters.type) q.set('type', filters.type)
    if (page > 1) q.set('page', String(page))
    const s = q.toString()
    return s ? `${base}?${s}` : base
  }
  if (past.totalPages > 0 && filters.page > past.totalPages) redirect(href(past.totalPages))

  return (
    <>
      <PageBanner title={l.heading ?? ''} subtitle={l.intro} locale={locale} t={t} crumbs={[{ label: l.heading ?? '' }]} />
      <Container className="flex flex-col gap-10 py-8 sm:py-10">
        <form method="get" action={base} className="flex flex-wrap items-end gap-3 rounded-2xl bg-surface p-4 shadow-(--shadow-card)">
          <label className="block text-sm font-semibold text-ink">
            {l.filterType}
            <select name="type" defaultValue={filters.type ?? ''} className="mt-1 h-11 rounded-xl border border-border bg-surface px-3 text-base text-ink">
              <option value="">{l.filterAll}</option>
              {MEETING_TYPES.map((m) => (
                <option key={m.value} value={m.value}>
                  {types[textKey(m.value)] || m.label}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="h-11 rounded-full bg-primary px-6 font-semibold text-primary-foreground hover:bg-primary/90">
            {l.showButton}
          </button>
        </form>

        <section aria-labelledby="upcoming">
          <h2 id="upcoming" className="font-heading text-2xl font-bold text-primary">
            {l.upcomingHeading}
          </h2>
          {upcoming.length === 0 ? (
            <p className="mt-3 text-sm text-ink-muted">{l.noUpcoming}</p>
          ) : (
            <ul className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {upcoming.map((m) => (
                <MeetingCard key={m.id} m={m} locale={locale} texts={texts} />
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="past">
          <h2 id="past" className="font-heading text-2xl font-bold text-primary">
            {l.pastHeading}
          </h2>
          {past.docs.length === 0 ? (
            <p className="mt-3 text-sm text-ink-muted">{l.noPast}</p>
          ) : (
            <ul className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {past.docs.map((m) => (
                <MeetingCard key={m.id} m={m} locale={locale} texts={texts} />
              ))}
            </ul>
          )}
          {past.totalPages > 1 && (
            <nav aria-label={l.pagesLabel ?? undefined} className="mt-6 flex flex-wrap items-center justify-between gap-3">
              {past.page && past.page > 1 ? (
                <Link href={href(past.page - 1)} rel="prev" className="inline-flex min-h-10 items-center rounded-full border border-border px-4 text-sm font-semibold text-primary">
                  ← {l.previous}
                </Link>
              ) : (
                <span />
              )}
              <p className="text-sm text-ink-muted">{fill(l.pageOf ?? '', { page: past.page ?? 1, pages: past.totalPages })}</p>
              {past.hasNextPage && past.nextPage ? (
                <Link href={href(past.nextPage)} rel="next" className="inline-flex min-h-10 items-center rounded-full border border-border px-4 text-sm font-semibold text-primary">
                  {l.next} →
                </Link>
              ) : (
                <span />
              )}
            </nav>
          )}
        </section>
      </Container>
    </>
  )
}
