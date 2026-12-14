import type { CollectionSlug } from 'payload'

import type { Locale } from '@/i18n/config'

/**
 * Collections an editor can link to (CMS `link` field and rich-text internal links). Each needs a
 * `slug` field and a public detail page. Keep the rich-text `LinkFeature` lists in
 * `fields/defaultLexical.ts` and `fields/enhancedLexical.ts` in step (they read this list).
 */
export const LINKABLE_COLLECTIONS = [
  'pages',
  'news',
  'events',
  'places',
  'facilities',
] as const satisfies CollectionSlug[]

export type LinkableCollection = (typeof LINKABLE_COLLECTIONS)[number]

/** URL segment of each collection's detail pages, after the locale. */
const PATH_PREFIX: Record<LinkableCollection, string> = {
  pages: '', // Pages live at /<locale>/<slug>
  news: '/news',
  events: '/events',
  places: '/places',
  facilities: '/facilities',
}

/**
 * Places and Facilities are split across category sections (approved Places plan):
 *   temples → /places/temples/<slug>, other places → /places/<slug>,
 *   schools & college → /education/<slug>, hospitals & clinics → /healthcare/<slug>,
 *   everything else (bank, bus stop, offices…) → /facilities/<slug>.
 */
const CATEGORY_PREFIX: Partial<Record<LinkableCollection, Record<string, string>>> = {
  // Places of worship share the religious section (its page and filters are worded in the CMS).
  places: { temple: '/places/temples', church: '/places/temples', masjid: '/places/temples' },
  facilities: {
    'government-school': '/education',
    'private-school': '/education',
    college: '/education',
    'government-hospital': '/healthcare',
    'private-hospital': '/healthcare',
    clinic: '/healthcare',
  },
}

/**
 * Pages served at a nested address by their own route (section landing pages). Every other Page
 * lives at /<locale>/<slug>.
 */
export const PAGE_PATHS: Record<string, string> = {
  places: '/places',
  temples: '/places/temples',
  education: '/education',
  healthcare: '/healthcare',
  facilities: '/facilities',
  news: '/news',
  achievers: '/achievers',
  development: '/development',
}

/**
 * Public path of a document, e.g. `docPath('news', 'gram-sabha', 'en')` → `/en/news/gram-sabha`.
 * Pass the document's `category` for Places / Facilities so it lands in the right section.
 */
export const docPath = (
  collection: LinkableCollection,
  slug: string,
  locale: Locale,
  category?: string | null,
): string => {
  if (collection === 'pages' && slug === HOME_SLUG) return `/${locale}`
  if (collection === 'pages' && PAGE_PATHS[slug]) return `/${locale}${PAGE_PATHS[slug]}`
  const prefix = (category && CATEGORY_PREFIX[collection]?.[category]) || PATH_PREFIX[collection]
  return `/${locale}${prefix}/${slug}`
}

/** The `category` of a populated document, if it has one (Places / Facilities). */
export const categoryOf = (doc: unknown): string | undefined =>
  doc && typeof doc === 'object' && 'category' in doc && typeof doc.category === 'string'
    ? doc.category
    : undefined

/** Slug of the Pages document rendered at /kn and /en. */
export const HOME_SLUG = 'home'

export const isLinkableCollection = (value: string): value is LinkableCollection =>
  (LINKABLE_COLLECTIONS as readonly string[]).includes(value)

/** Google Maps directions to a point; free, no API key. Only for VERIFIED coordinates. */
export const directionsUrl = (lat: number, lng: number) =>
  `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`

/**
 * First parts of addresses the website answers by itself (its own routes, and the short
 * addresses that redirect, see next.config.ts). Any other one-part address ("/contact") is a CMS
 * page and exists only once that page is published.
 */
const SITE_ROUTES = new Set([
  'news', 'places', 'education', 'healthcare', 'facilities', 'resident', 'login', 'register',
  'forgot-password', 'reset-password', 'confirm-email', 'verify-email', 'services', 'complaints', 'development',
  'gram-sabha', 'announcements',
])

/**
 * Stage 3.0 (bug B4): a menu or footer link typed as an address ("/contact") is shown only when
 * that address has a page, so visitors never land on "not found". Publishing the CMS page makes
 * the link appear by itself. Outside links, anchors and multi-part addresses are left as they are.
 */
export function reachable(href: string, publishedPages: ReadonlySet<string>): boolean {
  if (!href.startsWith('/') || href.startsWith('//')) return true
  const parts = href.split(/[?#]/)[0]!.split('/').filter(Boolean)
  const [, first, ...rest] = parts // parts[0] is the language
  if (!first) return true // the homepage
  if (SITE_ROUTES.has(first)) return true
  if (rest.length) return true
  // A CMS page, at /<slug> or at its own nested address (e.g. "temples" → /places/temples).
  return publishedPages.has(first) && (!PAGE_PATHS[first] || PAGE_PATHS[first] === `/${first}`)
}
