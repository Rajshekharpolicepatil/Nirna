import { clip, decodeEntities, isoDate, plainText } from '../normalize'
import type { FetchLike, FetchResult, NormalizedArticle } from '../types'
import { getText, ProviderError } from './http'

/** First matching element's inner text (CDATA allowed), or undefined. */
const tag = (xml: string, name: string) => {
  const m = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i'))
  return m?.[1]
}
const attr = (xml: string, name: string, attribute: string) => {
  const m = xml.match(new RegExp(`<${name}\\s[^>]*${attribute}\\s*=\\s*["']([^"']+)["']`, 'i'))
  return m?.[1]
}

/**
 * Minimal RSS 2.0 / Atom reader for official feeds (no extra package). Reads title, link,
 * guid/id, date and a short plain-text description of each item; ignores everything else.
 */
export function parseFeed(
  xml: string,
  feed: {
    publisherName: string
    publisherUrl?: string
    language?: string
    coverageHint?: NormalizedArticle['coverageHint']
  },
): NormalizedArticle[] {
  if (!/<(rss|feed|rdf:RDF)[\s>]/i.test(xml)) throw new ProviderError('not an RSS or Atom feed')
  const blocks = [...xml.matchAll(/<(item|entry)(?:\s[^>]*)?>([\s\S]*?)<\/\1>/gi)].map((m) => m[2]!)
  const out: NormalizedArticle[] = []
  for (const b of blocks) {
    const title = plainText(tag(b, 'title') ?? '')
    const link = decodeEntities((tag(b, 'link') ?? attr(b, 'link', 'href') ?? '').trim())
    if (!title || !/^https?:\/\//i.test(link)) continue
    const id = plainText(tag(b, 'guid') ?? tag(b, 'id') ?? '') || undefined
    const description = plainText(tag(b, 'description') ?? tag(b, 'summary') ?? '')
    out.push({
      externalId: id,
      title,
      summary: description ? clip(description, 300) : undefined,
      url: link,
      publishedAt: isoDate(
        tag(b, 'pubDate') ?? tag(b, 'published') ?? tag(b, 'updated') ?? tag(b, 'dc:date'),
      ),
      language: feed.language,
      publisherName: feed.publisherName,
      publisherUrl: feed.publisherUrl,
      coverageHint: feed.coverageHint,
    })
  }
  return out
}

export async function fetchRss(
  feedUrl: string,
  feed: Parameters<typeof parseFeed>[1],
  { fetchImpl, retryDelayMs }: { fetchImpl: FetchLike; retryDelayMs?: number },
): Promise<FetchResult> {
  try {
    const xml = await getText(fetchImpl, feedUrl, { label: feed.publisherName, retryDelayMs })
    return { articles: parseFeed(xml, feed), requests: 1, errors: [] }
  } catch (err) {
    const message = err instanceof ProviderError ? err.message : 'unreadable feed'
    return {
      articles: [],
      requests: 1,
      errors: [
        message.startsWith(feed.publisherName) ? message : `${feed.publisherName}: ${message}`,
      ],
    }
  }
}
