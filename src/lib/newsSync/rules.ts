import type { NormalizedArticle } from './types'

export type Location = 'nirna' | 'bidar' | 'karnataka' | 'india'
export type Category =
  | 'village'
  | 'education'
  | 'healthcare'
  | 'development'
  | 'government'
  | 'culture'
  | 'sports'
  | 'other'

// Whole words, English and Kannada spellings. Order = most local first.
const PLACE_PATTERNS: [Location, RegExp][] = [
  // ನಿರ್ಣಾ (the village's spelling; older text may say ನಿರ್ಣ) plus case endings (ನಿರ್ಣಾದ,
  // ನಿರ್ಣಾದಲ್ಲಿ, ನಿರ್ಣಾವನ್ನು…), but NOT the common words ನಿರ್ಣಯ ("decision") / ನಿರ್ಣಾಯಕ
  // ("decisive") or a longer word that merely contains it.
  ['nirna', /\bnirna\b|(?<![ಀ-೿])ನಿರ್ಣಾ?(?![ಯಾ])/i],
  ['bidar', /\bbidar\b|ಬೀದರ್|ಬೀದರ/i],
  [
    'karnataka',
    /\bkarnataka\b|\bbengaluru\b|\bbangalore\b|\bkalaburagi\b|\bgulbarga\b|\bhumnabad\b|\bbasavakalyan\b|ಕರ್ನಾಟಕ|ಬೆಂಗಳೂರು/i,
  ],
]

/**
 * Most local area an article is really about, and whether that is confident.
 * Nirna, Bidar and Karnataka need the place to be NAMED in the headline or summary — finding
 * an article through a "Bidar" search is not enough, and mentioning Bidar never makes it a Nirna
 * story. India-level is accepted for India-wide searches/feeds from Indian sources.
 */
export function classifyLocation(
  a: Pick<NormalizedArticle, 'title' | 'summary' | 'coverageHint' | 'publisherCountry'>,
): {
  location?: Location
  confident: boolean
  reason?: string
} {
  const text = `${a.title} ${a.summary ?? ''}`
  for (const [loc, pattern] of PLACE_PATTERNS) {
    if (pattern.test(text)) return { location: loc, confident: true }
  }
  if (
    a.coverageHint === 'india' &&
    (!a.publisherCountry || a.publisherCountry.toLowerCase() === 'in')
  ) {
    return { location: 'india', confident: true }
  }
  if (a.coverageHint) {
    return {
      location: a.coverageHint,
      confident: false,
      reason: `Found by a ${a.coverageHint} search/feed, but the place is not named in the headline or summary`,
    }
  }
  return { confident: false, reason: 'Location could not be determined' }
}

const CATEGORY_PATTERNS: [Category, RegExp][] = [
  ['education', /\b(school|college|university|student|exam|education|teacher|scholarship)s?\b/i],
  ['healthcare', /\b(hospital|health|clinic|doctor|vaccin\w*|disease|medical|ayushman)\b/i],
  ['culture', /\b(festival|jatre|jatra|temple|cultural|utsav|fair|celebrat\w*)\b/i],
  ['sports', /\b(sports?|cricket|kabaddi|tournament|athlet\w*|match)\b/i],
  [
    'development',
    /\b(road|water supply|drinking water|irrigation|electricity|infrastructure|construction|development|panchayat|sanitation)\b/i,
  ],
  [
    'government',
    /\b(government|scheme|minister|ministry|cabinet|policy|deputy commissioner|collector|election|notification)\b/i,
  ],
]

export function guessCategory(
  a: Pick<NormalizedArticle, 'title' | 'summary'>,
  fallback: Category = 'other',
): Category {
  const text = `${a.title} ${a.summary ?? ''}`
  return CATEGORY_PATTERNS.find(([, p]) => p.test(text))?.[0] ?? fallback
}

/** Nirna ⊂ Bidar ⊂ Karnataka ⊂ India. */
const NESTING: Location[] = ['nirna', 'bidar', 'karnataka', 'india']

/** A source covering an area also covers every place inside it (an India feed may carry Bidar news). */
export const withinCoverage = (location: Location, covered: Location[]) =>
  covered.some((c) => NESTING.indexOf(location) <= NESTING.indexOf(c))

export type SourceRules = {
  enabled: boolean
  autoPublish: boolean
  contentUsage: 'unknown' | 'headline-link' | 'summary' | 'full' | 'not-permitted'
  coverageLocations: Location[]
  attributionText?: string | null
}

export type Decision =
  | { action: 'exclude'; reasons: string[] }
  | { action: 'review' | 'publish'; reasons: string[]; location: Location }

/** Articles older than this are not imported (a news site, not an archive). */
export const MAX_AGE_DAYS = 14

/**
 * The automatic publishing rules (requirements 4.7). Publish only when EVERY rule passes and
 * the source allows automatic publishing; anything uncertain goes to Pending Review; things
 * that may never be shown, or are not about our areas at all, are excluded.
 */
export function decide(a: NormalizedArticle, source: SourceRules, now: Date): Decision {
  const reasons: string[] = []

  // Hard exclusions.
  if (!source.enabled) return { action: 'exclude', reasons: ['Source is disabled'] }
  if (source.contentUsage === 'not-permitted')
    return { action: 'exclude', reasons: ['Source does not permit reuse'] }
  if (a.publishedAt && now.getTime() - new Date(a.publishedAt).getTime() > MAX_AGE_DAYS * 864e5) {
    return { action: 'exclude', reasons: [`Older than ${MAX_AGE_DAYS} days`] }
  }
  const loc = classifyLocation(a)
  if (!loc.location)
    return {
      action: 'exclude',
      reasons: [loc.reason ?? 'Not about Nirna, Bidar, Karnataka or India'],
    }
  if (source.coverageLocations.length && !withinCoverage(loc.location, source.coverageLocations)) {
    return { action: 'exclude', reasons: [`Outside this source’s coverage (${loc.location})`] }
  }

  // Review-worthy doubts.
  if (!loc.confident) reasons.push(loc.reason ?? 'Location uncertain')
  if (source.contentUsage === 'unknown') reasons.push('Source content permission not yet confirmed')
  if (!a.publisherName || !/^https:\/\//i.test(a.url))
    reasons.push('Attribution or a secure original link is missing')
  if (a.title.length < 10) reasons.push('Headline too short to be meaningful')
  if (!a.publishedAt) reasons.push('No publication date')
  if (a.language && a.language !== 'en' && a.language !== 'kn') {
    reasons.push(
      `Written in "${a.language}" — the site shows Kannada and English only; needs translation`,
    )
  }
  if (!source.autoPublish) reasons.push('Source is set to review everything')

  return reasons.length
    ? { action: 'review', reasons, location: loc.location }
    : { action: 'publish', reasons: [], location: loc.location }
}
