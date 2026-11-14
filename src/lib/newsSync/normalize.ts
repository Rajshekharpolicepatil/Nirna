import { createHash } from 'node:crypto'

/** Tracking parameters that don't change which article a link points to. */
const TRACKING = /^(utm_|fbclid$|gclid$|mc_|ref$|ref_src$|cmpid$|ito$)/i

/**
 * The canonical form of an article address, used to recognise the same article arriving twice
 * (different tracking tags, http/https, trailing slash, letter case of the host).
 */
export function canonicalUrl(raw: string): string {
  try {
    const u = new URL(raw.trim())
    u.protocol = 'https:'
    u.hostname = u.hostname.toLowerCase().replace(/^www\./, '')
    u.hash = ''
    for (const key of [...u.searchParams.keys()]) if (TRACKING.test(key)) u.searchParams.delete(key)
    u.searchParams.sort()
    if (u.pathname !== '/') u.pathname = u.pathname.replace(/\/+$/, '')
    return u.toString()
  } catch {
    return raw.trim()
  }
}

/**
 * Headline reduced to letters, digits and their combining marks (any script) for comparing the
 * same story. Marks matter: Kannada/Hindi vowel signs are marks, and dropping them would make
 * different headlines look the same.
 */
export const normalizeHeadline = (title: string) =>
  title
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim()

const sha = (s: string) => createHash('sha256').update(s).digest('hex').slice(0, 40)

/**
 * The fingerprint stored in News.dedupeKey (unique in the database). The canonical URL is the
 * strongest identity; without one, publisher + headline + day.
 */
/** Calendar day in India (UTC+5:30) of a timestamp: `2026-11-14`. */
export function indiaDay(iso: string): string {
  const t = new Date(iso).getTime()
  return Number.isNaN(t) ? iso.slice(0, 10) : new Date(t + 5.5 * 36e5).toISOString().slice(0, 10)
}

export function dedupeKeyFor(a: {
  url?: string
  title: string
  publisherName: string
  publishedAt?: string
}) {
  if (a.url && /^https?:\/\//i.test(a.url)) return `u:${sha(canonicalUrl(a.url))}`
  const day = a.publishedAt ? indiaDay(a.publishedAt) : 'undated'
  return `h:${sha(`${a.publisherName.toLowerCase()}|${normalizeHeadline(a.title)}|${day}`)}`
}

/** Plain text from a feed's HTML/entities, collapsed, for headlines and short summaries. */
export function plainText(html: string): string {
  const stripTags = (s: string) =>
    s.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')
  // RSS often carries HTML that is itself entity-encoded (&lt;p&gt;…): strip, decode, strip again.
  const once = stripTags(html.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1'))
  return decodeEntities(stripTags(decodeEntities(once))).replace(/\s+/g, ' ').trim()
}

const NAMED: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
}
export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, code: string) => {
    if (code[0] === '#') {
      const n =
        code[1]?.toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10)
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m
    }
    return NAMED[code.toLowerCase()] ?? m
  })
}

/** Shorten to `max` characters at a word boundary, with an ellipsis. */
export function clip(text: string, max: number): string {
  if (text.length <= max) return text
  const cut = text.slice(0, max - 1)
  const at = cut.lastIndexOf(' ')
  return `${(at > max * 0.6 ? cut.slice(0, at) : cut).trimEnd()}…`
}

/** Valid ISO date string, or undefined. */
export function isoDate(value?: string | null): string | undefined {
  if (!value) return undefined
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString()
}
