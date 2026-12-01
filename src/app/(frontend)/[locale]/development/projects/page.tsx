import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'

import { cleanFilters, developmentTexts, financialYearOptions, formatRupees, listProjects } from '@/components/development/data'
import { ProgressBar, ProjectStatusBadge } from '@/components/development/ProjectStatusBadge'
import { Container } from '@/components/shared/Container'
import { PageBanner } from '@/components/shared/PageBanner'
import { statusKey } from '@/globals/DevelopmentTexts'
import { fill } from '@/email/layout'
import { isLocale } from '@/i18n/config'
import { getDictionary } from '@/i18n/getDictionary'
import { projectPath, projectsPath } from '@/lib/development/paths'
import { PROJECT_CATEGORIES, PROJECT_STATUSES, projectReference } from '@/lib/development/projects'
import { resolveImage } from '@/utilities/media'
import { routeMeta } from '@/seo/metadata'

export async function generateMetadata({ params, searchParams }: PageProps<'/[locale]/development/projects'>): Promise<Metadata> {
  const { locale } = await params
  if (!isLocale(locale)) return {}
  const p = (await developmentTexts(locale)).projects
  // Filters and pages share the list's address (canonical); a text search is not indexed.
  const { q } = cleanFilters(await searchParams)
  return routeMeta({ locale, pathFor: projectsPath, title: p?.heading, description: p?.intro, noindex: Boolean(q) })
}

/**
 * Development projects (Phase 3, Stage 3.2): published projects only, newest first, 12 a page,
 * with search and filters. Filters are a plain form and the pages plain links (they work without
 * JavaScript and can be bookmarked).
 */
export default async function ProjectsPage({ params, searchParams }: PageProps<'/[locale]/development/projects'>) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const filters = cleanFilters(await searchParams)
  const [texts, years, found] = await Promise.all([developmentTexts(locale), financialYearOptions(), listProjects(locale, filters)])
  const p = texts.projects ?? {}
  const statuses = (texts.statuses ?? {}) as Record<string, string | null | undefined>
  const categories = (texts.categories ?? {}) as Record<string, string | null | undefined>
  const t = getDictionary(locale)
  const base = projectsPath(locale)
  const href = (page: number) => {
    const q = new URLSearchParams()
    for (const [k, v] of Object.entries({ q: filters.q, status: filters.status, category: filters.category, year: filters.year })) if (v) q.set(k, v)
    if (page > 1) q.set('page', String(page))
    const s = q.toString()
    return s ? `${base}?${s}` : base
  }
  if (found.totalPages > 0 && filters.page > found.totalPages) redirect(href(found.totalPages))
  const filtered = Boolean(filters.q || filters.status || filters.category || filters.year)
  const select = 'mt-1 h-11 w-full rounded-xl border border-border bg-surface px-3 text-base text-ink'

  return (
    <>
      <PageBanner title={p.heading ?? ''} subtitle={p.intro} locale={locale} t={t} crumbs={[{ label: p.heading ?? '' }]} />
      <Container className="py-8 sm:py-10">
        <form method="get" action={base} role="search" className="grid gap-3 rounded-2xl bg-surface p-4 shadow-(--shadow-card) sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_auto] lg:items-end">
          <label className="block text-sm font-semibold text-ink">
            {p.searchLabel}
            <input name="q" type="search" defaultValue={filters.q} placeholder={p.searchPlaceholder ?? undefined} maxLength={80} className={select} />
          </label>
          <label className="block text-sm font-semibold text-ink">
            {p.filterStatus}
            <select name="status" defaultValue={filters.status ?? ''} className={select}>
              <option value="">{p.filterAll}</option>
              {PROJECT_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {statuses[statusKey(s.value)] || s.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-semibold text-ink">
            {p.filterCategory}
            <select name="category" defaultValue={filters.category ?? ''} className={select}>
              <option value="">{p.filterAll}</option>
              {PROJECT_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {categories[c.value] || c.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-semibold text-ink">
            {p.filterYear}
            <select name="year" defaultValue={filters.year ?? ''} className={select}>
              <option value="">{p.filterAll}</option>
              {years.map((y) => (
                <option key={y.value} value={y.value}>
                  {y.label}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="h-11 rounded-full bg-primary px-6 font-semibold text-primary-foreground hover:bg-primary/90">
            {p.searchButton}
          </button>
        </form>

        <p className="mt-6 text-sm text-ink-muted" aria-live="polite">
          {found.totalDocs > 0 ? fill(p.resultCount ?? '', { count: found.totalDocs }) : filtered ? p.emptyFiltered : p.empty}
        </p>

        {found.docs.length > 0 && (
          <ul className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {found.docs.map((doc) => {
              const reference = projectReference(doc.id, doc.createdAt)
              const image = resolveImage(doc.coverImage, 'card')
              const budget = formatRupees(doc.approvedBudgetPaise ?? doc.estimatedCostPaise, locale)
              const year = typeof doc.financialYear === 'object' && doc.financialYear ? doc.financialYear.label : null
              return (
                <li key={doc.id}>
                  <Link
                    href={projectPath(locale, reference)}
                    className="flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-(--shadow-card) transition-colors hover:border-primary/50"
                  >
                    <span className="relative block aspect-[16/9] bg-primary-soft">
                      {image && <Image src={image.src} alt={image.alt} fill sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover" />}
                    </span>
                    <span className="flex flex-1 flex-col gap-2 p-4">
                      <span className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-ink-muted">{reference}</span>
                        <ProjectStatusBadge status={doc.status} label={statuses[statusKey(doc.status)] || doc.status} />
                      </span>
                      <span className="font-heading text-lg leading-snug font-bold text-ink">{doc.title}</span>
                      {doc.summary && <span className="line-clamp-2 text-sm text-ink-muted">{doc.summary}</span>}
                      <span className="mt-auto flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted">
                        <span>{categories[doc.category] || doc.category}</span>
                        {year && <span>{year}</span>}
                        {budget && <span className="font-semibold text-ink">{budget}</span>}
                      </span>
                      <ProgressBar value={doc.progressPercent ?? 0} label={p.progressLabel ?? ''} />
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}

        {found.totalPages > 1 && (
          <nav aria-label={p.pagesLabel ?? undefined} className="mt-6 flex flex-wrap items-center justify-between gap-3">
            {found.page && found.page > 1 ? (
              <Link href={href(found.page - 1)} rel="prev" className="inline-flex min-h-10 items-center rounded-full border border-border px-4 text-sm font-semibold text-primary">
                ← {p.previous}
              </Link>
            ) : (
              <span />
            )}
            <p className="text-sm text-ink-muted">{fill(p.pageOf ?? '', { page: found.page ?? 1, pages: found.totalPages })}</p>
            {found.hasNextPage && found.nextPage ? (
              <Link href={href(found.nextPage)} rel="next" className="inline-flex min-h-10 items-center rounded-full border border-border px-4 text-sm font-semibold text-primary">
                {p.next} →
              </Link>
            ) : (
              <span />
            )}
          </nav>
        )}
      </Container>
    </>
  )
}
