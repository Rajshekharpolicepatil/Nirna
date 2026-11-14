import { clip, isoDate, plainText } from '../normalize'
import type { FetchLike, FetchResult, NormalizedArticle } from '../types'
import { getText, ProviderError } from './http'

type GNewsQuery = { query: string; coverageLocation: NormalizedArticle['coverageHint'] }

type GNewsResponse = {
  totalArticles?: number
  articles?: {
    id?: string
    title?: string
    description?: string | null
    url?: string
    publishedAt?: string
    lang?: string
    source?: { name?: string; url?: string; country?: string }
  }[]
  information?: Record<string, unknown>
}

/**
 * GNews search API (https://docs.gnews.io). One request per configured search. The API key is
 * read from the server environment only (GNEWS_API_KEY) and only ever placed in the outgoing
 * request URL — never stored, logged or sent to the browser.
 *
 * Only headline, short description, link, date and publisher are kept; GNews article content
 * and images are not used (publishers own them; see GNews terms §5).
 */
export async function fetchGNews(
  queries: GNewsQuery[],
  {
    apiKey,
    fetchImpl,
    max = 10,
    retryDelayMs,
  }: { apiKey?: string; fetchImpl: FetchLike; max?: number; retryDelayMs?: number },
): Promise<FetchResult> {
  if (!apiKey)
    return { articles: [], requests: 0, errors: ['GNews: GNEWS_API_KEY is not set on the server'] }
  const articles: NormalizedArticle[] = []
  const errors: string[] = []
  let requests = 0
  let notice: string | undefined

  for (const q of queries) {
    const params = new URLSearchParams({
      q: q.query,
      lang: 'en',
      country: 'in',
      max: String(max),
      in: 'title,description',
      sortby: 'publishedAt',
      apikey: apiKey,
    })
    requests++
    try {
      const body = await getText(fetchImpl, `https://gnews.io/api/v4/search?${params.toString()}`, {
        label: `GNews "${q.query}"`,
        retryDelayMs,
      })
      const data = JSON.parse(body) as GNewsResponse
      if (data.information && !notice) notice = 'Free plan: articles arrive with a 12-hour delay'
      for (const a of data.articles ?? []) {
        if (!a.title || !a.url || !a.source?.name) continue
        articles.push({
          externalId: a.id || undefined,
          title: plainText(a.title),
          summary: a.description ? clip(plainText(a.description), 300) : undefined,
          url: a.url,
          publishedAt: isoDate(a.publishedAt),
          language: a.lang || 'en',
          publisherName: a.source.name,
          publisherUrl: a.source.url,
          publisherCountry: a.source.country,
          coverageHint: q.coverageLocation,
        })
      }
    } catch (err) {
      errors.push(
        err instanceof ProviderError ? err.message : `GNews "${q.query}": unreadable response`,
      )
      // Out of quota or bad key: the remaining searches would fail the same way.
      if (err instanceof ProviderError && (err.status === 401 || err.status === 403)) break
    }
  }
  return {
    articles,
    requests,
    errors,
    usage: `${requests} request(s) this run${notice ? ` · ${notice}` : ''}`,
  }
}
