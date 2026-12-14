import Link from 'next/link'

import { newsCategories, newsLocations } from '@/collections/news/options'
import { type NewsCardData, NewsArticleCard } from '@/components/news/NewsArticleCard'
import { Container } from '@/components/shared/Container'
import { Icon } from '@/components/shared/Icon'
import type { News, NewsPortalBlock as NewsPortalBlockProps } from '@/payload-types'
import { resolveImage } from '@/utilities/media'
import { getAnnouncements, getFeaturedNews, getNewsList } from '@/utilities/newsQueries'
import { docPath } from '@/utilities/routes'

import { type BlockContext, formatDate, otherLocale } from '../shared'
import { portalLabels } from './labels'

const EXTERNAL = new Set(['external_api', 'official_rss'])

/**
 * Public News portal: search, location and category filters, featured news, latest news (paged)
 * and announcements. Reporter and external articles come from the same collection; external
 * ones are clearly labelled with their publisher.
 */
export async function NewsPortalBlockComponent({
  block,
  locale,
  t,
  view,
}: { block: NewsPortalBlockProps } & BlockContext) {
  const labels = portalLabels(block)
  const location = view?.newsLocation
  const q = (view?.query?.q ?? '').trim().slice(0, 100)
  const category = newsCategories.some((c) => c.value === view?.query?.category)
    ? view!.query!.category!
    : ''
  const page = Math.max(1, Number(view?.query?.page) || 1)
  const filtered = Boolean(q || category || page > 1)
  const pageSize = block.pageSize ?? 9

  // Featured articles belong to the unfiltered view. They are left out of EVERY page of the
  // latest list (so paging stays even and nothing appears twice); the block shows on page 1.
  const [featured, announcements] = await Promise.all([
    q || category ? Promise.resolve([]) : getFeaturedNews(locale, location, 3),
    getAnnouncements(locale, 5),
  ])
  const list = await getNewsList(locale, {
    location,
    category: category || undefined,
    q: q || undefined,
    page,
    limit: pageSize,
    exclude: featured.map((d) => d.id),
  })
  const showFeatured = page === 1 && featured.length > 0
  // No news at all in this language: say so, and offer the other language's news openly (never
  // shown here as if it were in this language, and never machine-translated).
  const other = otherLocale(locale)
  const otherHasNews =
    list.totalDocs === 0 && !showFeatured && !filtered && !location && block.otherLanguageLink
      ? (await getNewsList(other, { limit: 1 })).totalDocs > 0
      : false

  const toCard = (doc: News): NewsCardData => {
    const external = EXTERNAL.has(doc.newsOrigin)
    return {
      href: docPath('news', doc.slug, locale),
      title: doc.title ?? '',
      summary: doc.summary,
      category: labels.category[doc.category] || undefined,
      location: block.showLocationFilters ? labels.location[doc.coverageLocation] || undefined : undefined,
      date: doc.publishedAt ? formatDate(doc.publishedAt, locale) : undefined,
      dateTime: doc.publishedAt ?? undefined,
      image: external ? undefined : resolveImage(doc.featuredImage),
      external,
      sourceName: external ? doc.sourceName : undefined,
    }
  }
  const latest = list.docs as News[]
  const badges = { nirna: block.nirnaBadge ?? '', external: block.externalBadge ?? '' }
  const placeholder = (title: string) => ({
    label: t.placeholder.photo,
    illustrative: t.placeholder.illustrative,
    alt: t.placeholder.photoAlt(title),
  })

  const base = location ? `/${locale}/news/${location}` : `/${locale}/news`
  const href = (extra: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams()
    const merged = { q: q || undefined, category: category || undefined, ...extra }
    for (const [k, v] of Object.entries(merged))
      if (v !== undefined && v !== '' && !(k === 'page' && Number(v) === 1)) p.set(k, String(v))
    const s = p.toString()
    return s ? `${base}?${s}` : base
  }

  const chip = (active: boolean) =>
    `inline-flex h-10 shrink-0 items-center rounded-full border px-4 text-sm font-semibold transition-colors ${
      active
        ? 'border-primary bg-primary text-primary-foreground'
        : 'border-border bg-surface text-ink hover:border-primary/50'
    }`

  return (
    <section className="py-8 sm:py-10">
      <Container>
        {/* Search */}
        <form method="get" action={base} role="search" className="flex flex-col gap-2 sm:flex-row">
          <label className="relative flex-1">
            <span className="sr-only">{block.searchLabel || block.searchPlaceholder}</span>
            <Icon
              name="search"
              className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-ink-muted"
            />
            <input
              type="search"
              name="q"
              defaultValue={q}
              maxLength={100}
              placeholder={block.searchPlaceholder ?? ''}
              className="h-12 w-full rounded-full border border-border bg-surface pr-4 pl-12 text-base shadow-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </label>
          {category && <input type="hidden" name="category" value={category} />}
          <button
            type="submit"
            className="h-12 rounded-full bg-primary px-6 font-semibold text-primary-foreground hover:bg-primary-hover"
          >
            {block.searchButton}
          </button>
        </form>

        {/* Location filters (separate addresses); off unless switched on in the CMS. */}
        {block.showLocationFilters && (
          <nav
            aria-label={block.allLocationsLabel ?? undefined}
            className="-mx-4 mt-5 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0"
          >
            <Link
              href={`/${locale}/news${category ? `?category=${category}` : ''}`}
              className={chip(!location)}
              aria-current={!location ? 'page' : undefined}
            >
              {block.allLocationsLabel}
            </Link>
            {newsLocations.map((l) => (
              <Link
                key={l.value}
                href={`/${locale}/news/${l.value}${category ? `?category=${category}` : ''}`}
                className={chip(location === l.value)}
                aria-current={location === l.value ? 'page' : undefined}
              >
                {labels.location[l.value]}
              </Link>
            ))}
          </nav>
        )}

        {/* Category filters */}
        <nav
          aria-label={block.allCategoriesLabel ?? undefined}
          className="-mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0"
        >
          <Link
            href={href({ category: undefined, page: undefined })}
            className={chip(!category)}
            aria-current={!category ? 'true' : undefined}
          >
            {block.allCategoriesLabel}
          </Link>
          {newsCategories
            .filter((c) => labels.category[c.value])
            .map((c) => (
              <Link
                key={c.value}
                href={href({ category: c.value, page: undefined })}
                className={chip(category === c.value)}
                aria-current={category === c.value ? 'true' : undefined}
              >
                {labels.category[c.value]}
              </Link>
            ))}
        </nav>

        {(q || category) && (
          <p className="mt-4 text-sm text-ink-muted" role="status">
            {block.resultsFor} {q && <strong className="text-ink">“{q}”</strong>}
            {category && <strong className="text-ink"> {labels.category[category]}</strong>} ·{' '}
            <Link
              href={base}
              className="font-semibold text-primary underline-offset-4 hover:underline"
            >
              {block.clearLabel}
            </Link>
          </p>
        )}

        <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="min-w-0 space-y-10">
            {showFeatured && (
              <section aria-labelledby="news-featured">
                <h2
                  id="news-featured"
                  className="font-heading text-2xl font-bold text-primary sm:text-3xl"
                >
                  {block.featuredHeading}
                </h2>
                <ul className="mt-4 space-y-5">
                  {featured.map((doc, i) => (
                    <li key={doc.id}>
                      <NewsArticleCard
                        item={toCard(doc)}
                        badges={badges}
                        placeholder={placeholder(doc.title ?? '')}
                        featured={i === 0}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section aria-labelledby="news-latest">
              <h2
                id="news-latest"
                className="font-heading text-2xl font-bold text-primary sm:text-3xl"
              >
                {location
                  ? `${block.latestHeading} · ${labels.location[location]}`
                  : block.latestHeading}
              </h2>
              {latest.length === 0 && !showFeatured ? (
                <div className="mt-4 rounded-2xl border border-dashed border-border bg-surface px-5 py-10 text-center text-ink-muted">
                  <p>{filtered || location ? block.noResultsText : block.emptyText}</p>
                  {otherHasNews && (
                    <p className="mt-3">
                      {block.otherLanguageText}{' '}
                      <Link
                        href={`/${other}/news`}
                        hrefLang={other}
                        className="font-semibold text-primary underline-offset-4 hover:underline"
                      >
                        {block.otherLanguageLink}
                      </Link>
                    </p>
                  )}
                </div>
              ) : (
                <ul className="mt-4 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                  {latest.map((doc) => (
                    <li key={doc.id}>
                      <NewsArticleCard
                        item={toCard(doc)}
                        badges={badges}
                        placeholder={placeholder(doc.title ?? '')}
                      />
                    </li>
                  ))}
                </ul>
              )}
              {list.totalPages > 1 && (
                <nav
                  aria-label={block.pageLabel?.replace(/\{.*?\}/g, '').trim() || undefined}
                  className="mt-6 flex items-center justify-center gap-3 text-sm"
                >
                  {list.hasPrevPage && (
                    <Link href={href({ page: page - 1 })} className={chip(false)}>
                      ← {block.previousLabel}
                    </Link>
                  )}
                  <span className="text-ink-muted">
                    {(block.pageLabel ?? '{page} / {total}')
                      .replace('{page}', String(list.page))
                      .replace('{total}', String(list.totalPages))}
                  </span>
                  {list.hasNextPage && (
                    <Link href={href({ page: page + 1 })} className={chip(false)}>
                      {block.nextLabel} →
                    </Link>
                  )}
                </nav>
              )}
            </section>
          </div>

          <aside aria-labelledby="news-announcements" className="lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-2xl bg-primary-soft p-5">
              <h2
                id="news-announcements"
                className="flex items-center gap-2 font-heading text-xl font-bold text-primary"
              >
                <Icon name="megaphone" className="size-5" />
                {block.announcementsHeading}
              </h2>
              {announcements.length === 0 ? (
                <p className="mt-3 text-sm text-ink-muted">{block.announcementsEmptyText}</p>
              ) : (
                <ul className="mt-3 divide-y divide-primary/15">
                  {announcements.map((a) => (
                    <li key={a.id} className="py-3">
                      <Link
                        href={docPath('news', a.slug, locale)}
                        className="font-semibold text-ink hover:text-primary hover:underline"
                      >
                        {a.title}
                      </Link>
                      {a.publishedAt && (
                        <p className="mt-0.5 text-xs text-ink-muted">
                          <time dateTime={a.publishedAt}>{formatDate(a.publishedAt, locale)}</time>
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>
        </div>
      </Container>
    </section>
  )
}
