import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter } from '@payloadcms/ui'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import type { AdminViewServerProps, Payload, TypedUser, Where } from 'payload'

import { isReporter, isSuperAdmin } from '@/access/roles'
import { newsCategories, newsLocations, newsOrigins, newsStatuses } from '@/collections/news/options'
import type { Media, News, NewsSource, NewsSyncLog, User } from '@/payload-types'

import { NewsRowActions } from './NewsRowActions'
import { SyncNowButton } from './SyncNowButton'

/**
 * /admin/news — the ONE central News Management area for the Super Admin. Every tab is a view
 * of the same News collection (or its private Sources / Sync History), never a separate system.
 */

type TabKey =
  | 'all'
  | 'reporter'
  | 'external'
  | 'pending'
  | 'published'
  | 'drafts'
  | 'unpublished'
  | 'deleted'
  | 'sources'
  | 'sync'

const ARTICLE_TABS: { key: TabKey; label: string; where: Where; trash?: boolean }[] = [
  { key: 'all', label: 'All News', where: {} },
  { key: 'reporter', label: 'Reporter News', where: { newsOrigin: { in: ['reporter', 'admin'] } } },
  { key: 'external', label: 'External News', where: { newsOrigin: { in: ['external_api', 'official_rss'] } } },
  { key: 'pending', label: 'Pending Review', where: { status: { equals: 'pending-review' } } },
  { key: 'published', label: 'Published', where: { status: { equals: 'published' } } },
  { key: 'drafts', label: 'Drafts', where: { status: { equals: 'draft' } } },
  { key: 'unpublished', label: 'Unpublished', where: { status: { equals: 'unpublished' } } },
  { key: 'deleted', label: 'Deleted', where: { deletedAt: { exists: true } }, trash: true },
]

const SORTS = {
  '-publishedAt': 'Newest published',
  publishedAt: 'Oldest published',
  '-updatedAt': 'Recently changed',
  '-createdAt': 'Recently added',
} as const
type SortKey = keyof typeof SORTS

const PAGE_SIZE = 20

const label = (list: readonly { value: string; label: string }[], value?: string | null) =>
  list.find((o) => o.value === value)?.label ?? value ?? '—'

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? ''

const fmt = (iso?: string | null) =>
  iso
    ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' }).format(new Date(iso))
    : '—'

export async function NewsManagementView({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { req, permissions, visibleEntities, locale } = initPageResult
  const user = req.user
  if (!user) redirect('/admin/login')
  if (!isSuperAdmin(user)) redirect(isReporter(user) ? '/admin/reporter' : '/admin')

  const sp = searchParams ?? {}
  const tab = (one(sp.tab) || 'all') as TabKey
  const q = one(sp.q).trim().slice(0, 100)
  const category = one(sp.category)
  const location = one(sp.location)
  const author = Number(one(sp.author)) || undefined
  const sort: SortKey = one(sp.sort) in SORTS ? (one(sp.sort) as SortKey) : '-publishedAt'
  const page = Math.max(1, Number(one(sp.page)) || 1)
  const localeCode = locale?.code ?? 'en'

  const payload = req.payload
  const counts = await tabCounts(payload, user)

  return (
    <DefaultTemplate
      i18n={req.i18n}
      locale={locale}
      params={params}
      payload={payload}
      permissions={permissions}
      searchParams={searchParams}
      user={user}
      visibleEntities={visibleEntities}
    >
      <Gutter>
        <div className="nrd nnm">
          <header className="nrd-hero">
            <div>
              <p className="nrd-hero__eyebrow">News Management</p>
              <h1 className="nrd-hero__title">All NIRNA news in one place</h1>
              <p className="nrd-hero__text">
                Reporter articles and external news from approved sources share one collection.
              </p>
            </div>
            <div className="nnm-hero-actions">
              <Link className="nrd-btn nrd-btn--primary" href="/admin/collections/news/create">
                + Create Article
              </Link>
              <Link className="nrd-btn nrd-btn--light" href="/admin/reporters">
                Reporters
              </Link>
            </div>
          </header>

          <nav className="nrd-tabs" aria-label="News Management sections">
            {[...ARTICLE_TABS.map((t) => ({ key: t.key, label: t.label })), { key: 'sources' as const, label: 'News Sources' }, { key: 'sync' as const, label: 'Sync History' }].map((t) => (
              <Link
                key={t.key}
                href={`/admin/news?tab=${t.key}`}
                className="nrd-tab"
                aria-current={tab === t.key ? 'page' : undefined}
                aria-selected={tab === t.key}
              >
                {t.label} <span className="nrd-tab__count">{counts[t.key] ?? 0}</span>
              </Link>
            ))}
          </nav>

          {tab === 'sources' ? (
            <SourcesPanel payload={payload} user={user} />
          ) : tab === 'sync' ? (
            <SyncPanel payload={payload} user={user} />
          ) : (
            <ArticlesPanel
              payload={payload}
              user={user}
              tab={tab}
              q={q}
              category={category}
              location={location}
              author={author}
              sort={sort}
              page={page}
              locale={localeCode}
            />
          )}
        </div>
      </Gutter>
    </DefaultTemplate>
  )
}

async function tabCounts(payload: Payload, user: TypedUser): Promise<Partial<Record<TabKey, number>>> {
  const asUser = { overrideAccess: false, user } as const
  const entries = await Promise.all([
    ...ARTICLE_TABS.map(async (t) => {
      const r = await payload.count({ collection: 'news', where: t.where, trash: Boolean(t.trash), ...asUser })
      return [t.key, r.totalDocs] as const
    }),
    payload.count({ collection: 'news-sources', ...asUser }).then((r) => ['sources', r.totalDocs] as const),
    payload.count({ collection: 'news-sync-logs', ...asUser }).then((r) => ['sync', r.totalDocs] as const),
  ])
  return Object.fromEntries(entries)
}

async function ArticlesPanel({
  payload,
  user,
  tab,
  q,
  category,
  location,
  author,
  sort,
  page,
  locale,
}: {
  payload: Payload
  user: TypedUser
  tab: TabKey
  q: string
  category: string
  location: string
  author?: number
  sort: SortKey
  page: number
  locale: string
}) {
  const def = ARTICLE_TABS.find((t) => t.key === tab) ?? ARTICLE_TABS[0]!
  const and: Where[] = [def.where]
  if (q) and.push({ or: [{ title: { like: q } }, { sourceName: { like: q } }, { slug: { like: q } }] })
  if (newsCategories.some((c) => c.value === category)) and.push({ category: { equals: category } })
  if (newsLocations.some((l) => l.value === location)) and.push({ coverageLocation: { equals: location } })
  if (author) and.push({ author: { equals: author } })

  const result = await payload.find({
    collection: 'news',
    where: { and },
    trash: Boolean(def.trash),
    locale: locale as 'en' | 'kn',
    // Admin list only: show the other language's headline when this one is missing.
    fallbackLocale: locale === 'en' ? 'kn' : 'en',
    depth: 1,
    limit: PAGE_SIZE,
    page,
    sort,
    overrideAccess: false,
    user,
  })

  const keep = (extra: Record<string, string | number>) => {
    const p = new URLSearchParams({ tab, ...(q && { q }), ...(category && { category }), ...(location && { location }), ...(author && { author: String(author) }), sort })
    for (const [k, v] of Object.entries(extra)) p.set(k, String(v))
    return `/admin/news?${p.toString()}`
  }

  return (
    <section aria-label={def.label}>
      <form className="nnm-filters" method="get" action="/admin/news">
        <input type="hidden" name="tab" value={tab} />
        {author && <input type="hidden" name="author" value={author} />}
        <label>
          <span>Search</span>
          <input type="search" name="q" defaultValue={q} placeholder="Headline, source or address" />
        </label>
        <label>
          <span>Category</span>
          <select name="category" defaultValue={category}>
            <option value="">All categories</option>
            {newsCategories.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Location</span>
          <select name="location" defaultValue={location}>
            <option value="">All locations</option>
            {newsLocations.map((l) => (
              <option key={l.value} value={l.value}>
                {l.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Sort</span>
          <select name="sort" defaultValue={sort}>
            {Object.entries(SORTS).map(([value, text]) => (
              <option key={value} value={value}>
                {text}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="nrd-btn nrd-btn--primary">
          Apply
        </button>
        {(q || category || location || author) && (
          <Link className="nrd-btn nrd-btn--ghost" href={`/admin/news?tab=${tab}`}>
            Clear
          </Link>
        )}
      </form>

      {author && <p className="nnm-note">Showing one reporter’s articles.</p>}

      {result.docs.length === 0 ? (
        <p className="nrd-empty">Nothing here{q || category || location ? ' for these filters' : ''}.</p>
      ) : (
        <div className="nnm-table-wrap">
          <table className="nnm-table">
            <thead>
              <tr>
                <th scope="col">
                  <span className="nnm-sr">Image</span>
                </th>
                <th scope="col">Headline</th>
                <th scope="col">Category</th>
                <th scope="col">Location</th>
                <th scope="col">Origin</th>
                <th scope="col">Author / source</th>
                <th scope="col">Date</th>
                <th scope="col">Status</th>
                <th scope="col">
                  <span className="nnm-sr">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {(result.docs as News[]).map((doc) => {
                const media = typeof doc.featuredImage === 'object' ? (doc.featuredImage as Media | null) : null
                const thumb = media?.sizes?.thumbnail?.url || media?.url
                const authorUser = typeof doc.author === 'object' ? (doc.author as User | null) : null
                const external = doc.newsOrigin === 'external_api' || doc.newsOrigin === 'official_rss'
                const by = external ? doc.sourceName || '—' : authorUser?.name || authorUser?.email || '—'
                const title = doc.title || `#${doc.id}`
                return (
                  <tr key={doc.id}>
                    <td className="nnm-thumb">
                      {thumb ? (
                        // eslint-disable-next-line @next/next/no-img-element -- admin thumbnail
                        <img src={thumb} alt="" loading="lazy" />
                      ) : (
                        <span aria-hidden>📰</span>
                      )}
                    </td>
                    <th scope="row" className="nnm-title">
                      {title}
                      {external && doc.originalArticleUrl && (
                        <a className="nnm-source-link" href={doc.originalArticleUrl} target="_blank" rel="noopener noreferrer">
                          Original article ↗
                        </a>
                      )}
                    </th>
                    <td>{label(newsCategories, doc.category)}</td>
                    <td>{label(newsLocations, doc.coverageLocation)}</td>
                    <td>
                      <span className={`nnm-origin nnm-origin--${external ? 'external' : 'nirna'}`}>
                        {label(newsOrigins, doc.newsOrigin)}
                      </span>
                    </td>
                    <td>{by}</td>
                    <td>
                      {fmt(doc.publishedAt ?? doc.originalPublishedAt ?? doc.createdAt)}
                      {external && doc.importedAt && <span className="nnm-sub">Imported {fmt(doc.importedAt)}</span>}
                    </td>
                    <td>
                      <span className={`nrd-badge nrd-badge--${doc.status}`}>{label(newsStatuses, doc.status)}</span>
                      {external && doc.sourcePermissionStatus && (
                        <span className="nnm-sub">Use: {doc.sourcePermissionStatus}</span>
                      )}
                    </td>
                    <td>
                      <NewsRowActions id={doc.id} title={title} status={doc.status} deleted={Boolean(doc.deletedAt)} />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {result.totalPages > 1 && (
        <nav className="nnm-pages" aria-label="Pages">
          {result.hasPrevPage && (
            <Link className="nrd-btn nrd-btn--ghost nrd-btn--sm" href={keep({ page: page - 1 })}>
              ← Previous
            </Link>
          )}
          <span>
            Page {result.page} of {result.totalPages} · {result.totalDocs} articles
          </span>
          {result.hasNextPage && (
            <Link className="nrd-btn nrd-btn--ghost nrd-btn--sm" href={keep({ page: page + 1 })}>
              Next →
            </Link>
          )}
        </nav>
      )}
    </section>
  )
}

async function SourcesPanel({ payload, user }: { payload: Payload; user: TypedUser }) {
  const sources = await payload.find({
    collection: 'news-sources',
    limit: 100,
    depth: 0,
    sort: 'name',
    overrideAccess: false,
    user,
  })
  return (
    <section aria-label="News Sources">
      <div className="nnm-panel-head">
        <p>
          Approved APIs and RSS feeds. API keys are kept in the server settings, never here. Sources start
          disabled; anything uncertain waits in Pending Review.
        </p>
        <div className="nnm-hero-actions">
          <Link className="nrd-btn nrd-btn--ghost" href="/admin/collections/news-sources/create">
            + Add source
          </Link>
          <SyncNowButton />
        </div>
      </div>
      {sources.docs.length === 0 ? (
        <p className="nrd-empty">No sources yet.</p>
      ) : (
        <div className="nnm-table-wrap">
          <table className="nnm-table">
            <thead>
              <tr>
                <th scope="col">Source</th>
                <th scope="col">Type</th>
                <th scope="col">Enabled</th>
                <th scope="col">Auto-publish</th>
                <th scope="col">Content use</th>
                <th scope="col">Coverage</th>
                <th scope="col">Last successful sync</th>
                <th scope="col">Last error</th>
                <th scope="col">
                  <span className="nnm-sr">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {(sources.docs as NewsSource[]).map((s) => (
                <tr key={s.id}>
                  <th scope="row">{s.name}</th>
                  <td>{s.provider === 'gnews' ? 'API (GNews)' : 'RSS feed'}</td>
                  <td>{s.enabled ? 'Yes' : 'No'}</td>
                  <td>{s.autoPublish ? 'Yes' : 'No'}</td>
                  <td>{s.contentUsage}</td>
                  <td>{(s.coverageLocations ?? []).map((l) => label(newsLocations, l)).join(', ') || '—'}</td>
                  <td>{fmt(s.lastSuccessAt)}</td>
                  <td className="nnm-error-cell">{s.lastError || '—'}</td>
                  <td>
                    <Link className="nrd-btn nrd-btn--ghost nrd-btn--sm" href={`/admin/collections/news-sources/${s.id}`}>
                      Edit
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

async function SyncPanel({ payload, user }: { payload: Payload; user: TypedUser }) {
  const logs = await payload.find({
    collection: 'news-sync-logs',
    limit: 50,
    depth: 1,
    sort: '-startedAt',
    overrideAccess: false,
    user,
  })
  const time = (iso?: string | null) =>
    iso
      ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }).format(new Date(iso))
      : '—'
  return (
    <section aria-label="Sync History">
      <div className="nnm-panel-head">
        <p>Every collection run, scheduled or manual. “All sources” rows are whole runs; the others are per source.</p>
        <SyncNowButton />
      </div>
      {logs.docs.length === 0 ? (
        <p className="nrd-empty">No syncs have run yet.</p>
      ) : (
        <div className="nnm-table-wrap">
          <table className="nnm-table">
            <thead>
              <tr>
                <th scope="col">Started</th>
                <th scope="col">Finished</th>
                <th scope="col">Source</th>
                <th scope="col">Status</th>
                <th scope="col">Fetched</th>
                <th scope="col">New</th>
                <th scope="col">Duplicates</th>
                <th scope="col">Published</th>
                <th scope="col">For review</th>
                <th scope="col">Errors</th>
                <th scope="col">API usage</th>
              </tr>
            </thead>
            <tbody>
              {(logs.docs as NewsSyncLog[]).map((l) => (
                <tr key={l.id}>
                  <td>{time(l.startedAt)}</td>
                  <td>{time(l.finishedAt)}</td>
                  <td>{typeof l.source === 'object' && l.source ? l.source.name : <strong>All sources</strong>}</td>
                  <td>{l.status}</td>
                  <td>{l.fetched ?? 0}</td>
                  <td>{l.imported ?? 0}</td>
                  <td>{l.duplicates ?? 0}</td>
                  <td>{l.published ?? 0}</td>
                  <td>{l.heldForReview ?? 0}</td>
                  <td className="nnm-error-cell">{l.errors || '—'}</td>
                  <td>{l.apiUsage || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
