/**
 * The common format every external provider (GNews, RSS, future APIs) is converted into, so the
 * rest of the pipeline — location, duplicates, permissions, saving — never depends on a provider.
 */
export type NormalizedArticle = {
  /** The provider's own ID, when it has one (GNews `id`, RSS `guid`). */
  externalId?: string
  title: string
  /** Short plain-text description from the provider (never the full article). */
  summary?: string
  /** Original article address (where readers are sent). */
  url: string
  publishedAt?: string
  /** Two-letter language code, if known. */
  language?: string
  publisherName: string
  publisherUrl?: string
  publisherCountry?: string
  /** Most local area the search/feed that found it targets (a hint, not proof). */
  coverageHint?: 'nirna' | 'bidar' | 'karnataka' | 'india'
}

export type FetchResult = {
  articles: NormalizedArticle[]
  /** API requests made (for quota tracking). */
  requests: number
  errors: string[]
  /** Provider quota / usage text, when the provider reports it. */
  usage?: string
}

/** Injected so tests can replay recorded responses instead of calling the internet. */
export type FetchLike = (
  url: string,
  init?: { signal?: AbortSignal; headers?: Record<string, string> },
) => Promise<{
  ok: boolean
  status: number
  headers: { get(name: string): string | null }
  text(): Promise<string>
}>
