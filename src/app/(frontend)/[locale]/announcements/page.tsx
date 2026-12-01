import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'

import { formatDate } from '@/blocks/shared'
import { announcementTexts, archivedAnnouncements, cleanAnnouncementFilters, liveAnnouncements } from '@/components/development/announcements'
import { Container } from '@/components/shared/Container'
import { PageBanner } from '@/components/shared/PageBanner'
import { fill } from '@/email/layout'
import { isLocale, type Locale } from '@/i18n/config'
import { getDictionary } from '@/i18n/getDictionary'
import { ANNOUNCEMENT_CATEGORIES, announcementPath, announcementsPath } from '@/lib/development/announcements'
import type { Announcement } from '@/payload-types'
import { routeMeta } from '@/seo/metadata'

export async function generateMetadata({ params }: PageProps<'/[locale]/announcements'>): Promise<Metadata> {
  const { locale } = await params
  if (!isLocale(locale)) return {}
  const l = (await announcementTexts(locale)).list
  // Category and page filters share the list's address (canonical).
  return routeMeta({ locale, pathFor: announcementsPath, title: l?.heading, description: l?.intro })
}

type Row = Pick<Announcement, 'id' | 'title' | 'slug' | 'category' | 'summary' | 'liveFrom'>
const categoryKey = (c: string) => c.replace(/_([a-z])/g, (_, ch: string) => ch.toUpperCase())

function Card({ a, locale, categories }: { a: Row; locale: Locale; categories: Record<string, string | null | undefined> }) {
  const emergency = a.category === 'emergency'
  return (
    <li>
      <Link
        href={announcementPath(locale, a.slug)}
        className={`flex h-full flex-col gap-2 rounded-2xl border bg-surface p-4 shadow-(--shadow-card) transition-colors hover:border-primary/50 ${emergency ? 'border-danger' : 'border-border'}`}
      >
        <span className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
          <span className={emergency ? 'rounded-full bg-danger px-2 py-0.5 text-white' : 'text-ink-muted'}>{categories[categoryKey(a.category)] || a.category}</span>
          {a.liveFrom && <time dateTime={a.liveFrom} className="text-ink-muted">{formatDate(a.liveFrom, locale)}</time>}
        </span>
        <span className="font-heading text-lg leading-snug font-bold text-ink">{a.title}</span>
        {a.summary && <span className="line-clamp-3 text-sm text-ink-muted">{a.summary}</span>}
      </Link>
    </li>
  )
}

/**
 * Announcements (Phase 3, Stage 3.5): current ones (started, not expired), then the history of
 * expired ones (10 a page), with a category filter. Read on every request, so timing is exact.
 */
export default async function AnnouncementsPage({ params, searchParams }: PageProps<'/[locale]/announcements'>) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const filters = cleanAnnouncementFilters(await searchParams)
  const [texts, live, archive] = await Promise.all([announcementTexts(locale), liveAnnouncements(locale, filters), archivedAnnouncements(locale, filters)])
  const l = texts.list ?? {}
  const categories = (texts.categories ?? {}) as Record<string, string | null | undefined>
  const t = getDictionary(locale)
  const base = announcementsPath(locale)
  const href = (page: number) => {
    const q = new URLSearchParams()
    if (filters.category) q.set('category', filters.category)
    if (page > 1) q.set('page', String(page))
    const s = q.toString()
    return s ? `${base}?${s}` : base
  }
  if (archive.totalPages > 0 && filters.page > archive.totalPages) redirect(href(archive.totalPages))

  return (
    <>
      <PageBanner title={l.heading ?? ''} subtitle={l.intro} locale={locale} t={t} crumbs={[{ label: l.heading ?? '' }]} />
      <Container className="flex flex-col gap-10 py-8 sm:py-10">
        <form method="get" action={base} className="flex flex-wrap items-end gap-3 rounded-2xl bg-surface p-4 shadow-(--shadow-card)">
          <label className="block text-sm font-semibold text-ink">
            {l.filterCategory}
            <select name="category" defaultValue={filters.category ?? ''} className="mt-1 h-11 rounded-xl border border-border bg-surface px-3 text-base text-ink">
              <option value="">{l.filterAll}</option>
              {ANNOUNCEMENT_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {categories[categoryKey(c.value)] || c.label}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="h-11 rounded-full bg-primary px-6 font-semibold text-primary-foreground hover:bg-primary/90">
            {l.showButton}
          </button>
        </form>

        <section aria-labelledby="live">
          <h2 id="live" className="font-heading text-2xl font-bold text-primary">
            {l.liveHeading}
          </h2>
          {live.length === 0 ? (
            <p className="mt-3 text-sm text-ink-muted">{l.noLive}</p>
          ) : (
            <ul className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {live.map((a) => (
                <Card key={a.id} a={a} locale={locale} categories={categories} />
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="archive">
          <h2 id="archive" className="font-heading text-2xl font-bold text-primary">
            {l.archiveHeading}
          </h2>
          {archive.docs.length === 0 ? (
            <p className="mt-3 text-sm text-ink-muted">{l.noArchive}</p>
          ) : (
            <ul className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {archive.docs.map((a) => (
                <Card key={a.id} a={a} locale={locale} categories={categories} />
              ))}
            </ul>
          )}
          {archive.totalPages > 1 && (
            <nav aria-label={l.pagesLabel ?? undefined} className="mt-6 flex flex-wrap items-center justify-between gap-3">
              {archive.page && archive.page > 1 ? (
                <Link href={href(archive.page - 1)} rel="prev" className="inline-flex min-h-10 items-center rounded-full border border-border px-4 text-sm font-semibold text-primary">
                  ← {l.previous}
                </Link>
              ) : (
                <span />
              )}
              <p className="text-sm text-ink-muted">{fill(l.pageOf ?? '', { page: archive.page ?? 1, pages: archive.totalPages })}</p>
              {archive.hasNextPage && archive.nextPage ? (
                <Link href={href(archive.nextPage)} rel="next" className="inline-flex min-h-10 items-center rounded-full border border-border px-4 text-sm font-semibold text-primary">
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
