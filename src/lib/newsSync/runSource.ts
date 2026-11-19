import type { Payload, RequiredDataFromCollectionSlug, Where } from 'payload'

import type { NewsSource } from '@/payload-types'

import { writeAudit } from '@/lib/audit'

import { canonicalUrl, dedupeKeyFor, normalizeHeadline } from './normalize'
import { fetchGNews } from './providers/gnews'
import { fetchRss } from './providers/rss'
import { type Category, decide, guessCategory, type Location, type SourceRules } from './rules'
import type { FetchLike, FetchResult, NormalizedArticle } from './types'

export type SourceRunSummary = {
  sourceId: number
  sourceName: string
  status: 'success' | 'partial' | 'failed'
  fetched: number
  imported: number
  duplicates: number
  published: number
  heldForReview: number
  excluded: number
  errors: string[]
  logId?: number
}

export type RunOptions = {
  fetchImpl?: FetchLike
  now?: Date
  trigger?: 'schedule' | 'manual'
  /** Pause before a retry (tests use 0). */
  retryDelayMs?: number
  /** GNews key; defaults to the server environment. */
  gnewsApiKey?: string
}

/** Script of the headline beats a provider's language label (PIB marks Hindi items as English). */
export function detectLanguage(title: string, declared?: string): string | undefined {
  if (/[ಀ-೿]/.test(title)) return 'kn'
  if (/[ऀ-ॿ]/.test(title)) return 'hi'
  return declared
}

// System writes: the sync runs as the server itself, not as a signed-in user.
// skipAudit: the sync writes its own "external article imported" entries.
const SYSTEM = { overrideAccess: true, context: { disableRevalidate: true, skipAudit: true } } as const

/**
 * Collect from ONE approved source into the News collection (requirements 4.3):
 * fetch → normalise → classify location → skip duplicates → check permissions → save as
 * published (only when every rule passes) or pending-review → record Sync History + audit.
 */
export async function runSource(
  payload: Payload,
  source: NewsSource,
  opts: RunOptions = {},
): Promise<SourceRunSummary> {
  const now = opts.now ?? new Date()
  const fetchImpl = opts.fetchImpl ?? (fetch as unknown as FetchLike)
  const summary: SourceRunSummary = {
    sourceId: source.id,
    sourceName: source.name,
    status: 'success',
    fetched: 0,
    imported: 0,
    duplicates: 0,
    published: 0,
    heldForReview: 0,
    excluded: 0,
    errors: [],
  }

  const log = await payload.create({
    collection: 'news-sync-logs',
    data: {
      summary: `${source.name} — running`,
      source: source.id,
      trigger: opts.trigger ?? 'manual',
      status: 'running',
      startedAt: now.toISOString(),
    },
    ...SYSTEM,
  })
  summary.logId = log.id

  let fetched: FetchResult
  try {
    fetched = await fetchFrom(source, fetchImpl, opts)
  } catch (err) {
    fetched = { articles: [], requests: 0, errors: [`${source.name}: ${(err as Error).message}`] }
  }
  summary.fetched = fetched.articles.length
  summary.errors.push(...fetched.errors)

  const rules: SourceRules = {
    enabled: Boolean(source.enabled),
    autoPublish: Boolean(source.autoPublish),
    contentUsage: source.contentUsage,
    coverageLocations: (source.coverageLocations ?? []) as Location[],
    attributionText: source.attributionText,
  }

  for (const raw of fetched.articles) {
    const article: NormalizedArticle = {
      ...raw,
      language: detectLanguage(raw.title, raw.language ?? source.sourceLanguage ?? undefined),
    }
    try {
      const key = dedupeKeyFor(article)
      if (await isDuplicate(payload, source, article, key)) {
        summary.duplicates++
        continue
      }
      const decision = decide(article, rules, now)
      if (decision.action === 'exclude') {
        summary.excluded++
        continue
      }
      const created = await saveArticle(
        payload,
        source,
        article,
        key,
        decision.action,
        decision.location,
        decision.reasons,
        now,
      )
      if (!created) {
        summary.duplicates++ // lost a race against a parallel import: the unique key caught it
        continue
      }
      summary.imported++
      if (decision.action === 'publish') summary.published++
      else summary.heldForReview++
      await audit(payload, {
        action: 'external.imported',
        articleId: created.id,
        articleTitle: article.title,
        source: source.id,
        result:
          decision.action === 'publish'
            ? 'published automatically'
            : `pending review: ${decision.reasons.join('; ')}`,
      })
    } catch (err) {
      summary.errors.push(`“${article.title.slice(0, 60)}”: ${(err as Error).message}`)
    }
  }

  summary.status =
    summary.errors.length === 0
      ? 'success'
      : summary.imported + summary.duplicates > 0
        ? 'partial'
        : 'failed'
  const finished = new Date().toISOString()
  await payload.update({
    collection: 'news-sync-logs',
    id: log.id,
    data: {
      summary: `${source.name} — ${summary.status}: ${summary.imported} new, ${summary.duplicates} duplicate, ${summary.heldForReview} for review`,
      status: summary.status,
      finishedAt: finished,
      fetched: summary.fetched,
      imported: summary.imported,
      duplicates: summary.duplicates,
      published: summary.published,
      heldForReview: summary.heldForReview,
      excluded: summary.excluded,
      errors: summary.errors.join('\n') || null,
      apiUsage: fetched.usage ?? `${fetched.requests} request(s)`,
    },
    ...SYSTEM,
  })
  await payload.update({
    collection: 'news-sources',
    id: source.id,
    data: {
      lastSyncAt: finished,
      ...(summary.status !== 'failed' && { lastSuccessAt: finished }),
      lastError: summary.errors.length ? summary.errors.slice(0, 5).join('\n') : null,
    },
    ...SYSTEM,
  })
  return summary
}

function fetchFrom(
  source: NewsSource,
  fetchImpl: FetchLike,
  opts: RunOptions,
): Promise<FetchResult> {
  if (source.provider === 'gnews') {
    return fetchGNews(
      (source.queries ?? []).map((q) => ({
        query: q.query,
        coverageLocation: q.coverageLocation as Location,
      })),
      {
        apiKey: opts.gnewsApiKey ?? process.env.GNEWS_API_KEY,
        fetchImpl,
        retryDelayMs: opts.retryDelayMs,
      },
    )
  }
  if (!source.feedUrl)
    return Promise.resolve({
      articles: [],
      requests: 0,
      errors: [`${source.name}: no feed address`],
    })
  const coverage = (source.coverageLocations ?? []) as Location[]
  return fetchRss(
    source.feedUrl,
    {
      publisherName: source.name,
      publisherUrl: new URL(source.feedUrl).origin,
      language: source.sourceLanguage ?? undefined,
      // A feed covering one area hints that area; several areas give no hint.
      coverageHint: coverage.length === 1 ? coverage[0] : undefined,
    },
    { fetchImpl, retryDelayMs: opts.retryDelayMs },
  )
}

/**
 * Duplicate check before saving (requirements 4.5): the fingerprint, the provider's ID, the
 * original URL (as given and canonical), and — for the same publisher — the same headline within
 * a day. Includes deleted articles, so a removed item is not imported again.
 */
async function isDuplicate(
  payload: Payload,
  source: NewsSource,
  a: NormalizedArticle,
  key: string,
): Promise<boolean> {
  const or: Where[] = [
    { dedupeKey: { equals: key } },
    { originalArticleUrl: { in: [...new Set([a.url, canonicalUrl(a.url)])] } },
  ]
  if (a.externalId)
    or.push({
      and: [
        { externalArticleId: { equals: a.externalId } },
        { externalSource: { equals: source.id } },
      ],
    })
  const hit = await payload.find({
    collection: 'news',
    trash: true,
    where: { or },
    limit: 1,
    depth: 0,
    select: { slug: true },
    overrideAccess: true,
  })
  if (hit.docs.length) return true

  // Same publisher + same headline within a day either side (not a calendar day: a story
  // re-issued around midnight India time must still count as the same one).
  const at = a.publishedAt ? new Date(a.publishedAt).getTime() : NaN
  if (Number.isNaN(at)) return false
  const DAY = 864e5
  const sameDay = await payload.find({
    collection: 'news',
    trash: true,
    locale: 'all',
    where: {
      and: [
        { sourceName: { equals: a.publisherName } },
        { originalPublishedAt: { greater_than_equal: new Date(at - DAY).toISOString() } },
        { originalPublishedAt: { less_than_equal: new Date(at + DAY).toISOString() } },
      ],
    },
    limit: 100,
    depth: 0,
    select: { title: true },
    overrideAccess: true,
  })
  const wanted = normalizeHeadline(a.title)
  return sameDay.docs.some((d) => {
    const titles =
      typeof d.title === 'object' && d.title
        ? Object.values(d.title as Record<string, string>)
        : [d.title as string]
    return titles.some((t) => t && normalizeHeadline(t) === wanted)
  })
}

async function saveArticle(
  payload: Payload,
  source: NewsSource,
  a: NormalizedArticle,
  key: string,
  action: 'publish' | 'review',
  location: Location,
  reasons: string[],
  now: Date,
) {
  const locale = a.language === 'kn' ? 'kn' : 'en'
  const nowIso = now.toISOString()
  const official = source.provider === 'rss' && source.trustLevel === 'official'
  // Show only what the source permits: a summary needs "summary" or "full" permission.
  const showSummary = source.contentUsage === 'summary' || source.contentUsage === 'full'
  try {
    const data: RequiredDataFromCollectionSlug<'news'> = {
      title: a.title.slice(0, 200),
      ...(showSummary && a.summary && { summary: a.summary }),
      status: action === 'publish' ? 'published' : 'pending-review',
      publishedAt: action === 'publish' ? (a.publishedAt ?? nowIso) : undefined,
      category: guessCategory(a, (source.defaultCategory as Category | null) ?? 'other'),
      coverageLocation: location,
      newsOrigin: source.provider === 'gnews' ? 'external_api' : 'official_rss',
      sourceType: official ? 'government-rss' : 'external-news',
      sourceName: a.publisherName.slice(0, 160),
      sourceUrl: a.publisherUrl?.slice(0, 500),
      originalArticleUrl: a.url.slice(0, 1000),
      sourceAttribution: (source.attributionText || `Source: ${a.publisherName}`).slice(0, 300),
      externalSource: source.id,
      sourcePermissionStatus: source.contentUsage,
      externalArticleId: a.externalId?.slice(0, 300),
      originalLanguage: (['kn', 'en', 'hi'].includes(a.language ?? '') ? a.language : 'other') as
        'kn' | 'en' | 'hi' | 'other',
      dedupeKey: key,
      originalPublishedAt: a.publishedAt,
      importedAt: nowIso,
      lastSyncedAt: nowIso,
      reviewNote: reasons.length ? reasons.join('\n') : undefined,
      createdBySource: 'sync',
      // Filled in by the slug rule (from the English headline, else news-<date>-<code>).
      slug: '',
    }
    return await payload.create({ collection: 'news', locale, data, ...SYSTEM })
  } catch (err) {
    // The unique fingerprint refused a second copy (e.g. two syncs at once): not an error.
    if (
      /unique|duplicate|dedupe/i.test(
        String((err as { message?: string })?.message) +
          JSON.stringify((err as { data?: unknown })?.data ?? ''),
      )
    ) {
      return null
    }
    throw err
  }
}

export async function audit(
  payload: Payload,
  entry: {
    action: 'external.imported' | 'sync.started' | 'sync.completed'
    articleId?: number
    articleTitle?: string
    source?: number
    result?: string
  },
) {
  await writeAudit(payload, undefined, {
    action: entry.action,
    module: 'news',
    targetCollection: entry.articleId ? 'news' : undefined,
    recordId: entry.articleId,
    recordTitle: entry.articleTitle,
    source: entry.source,
    result: entry.result,
    actor: { type: 'system', label: 'Automatic sync' },
  })
}
