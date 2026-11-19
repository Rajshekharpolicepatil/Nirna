import config from '@payload-config'
import type { MetadataRoute } from 'next'
import { getPayload, type Where } from 'payload'

import { defaultLocale, locales, localeTags, type Locale } from '@/i18n/config'
import { SECTIONS } from '@/components/places/sections'
import { pageImage } from '@/seo/documents'
import { isHiddenFromSearch, shareImage } from '@/seo/metadata'
import { getNamedLocales, getSiteSettings } from '@/utilities/queries'
import { docPath, type LinkableCollection } from '@/utilities/routes'
import { absoluteUrl } from '@/utilities/siteUrl'

// Read on every request: always the published content, and it follows
// Site Settings › "Hide the whole site" without a deploy.
export const dynamic = 'force-dynamic'

/**
 * Collections (and categories) whose detail pages exist on the site. Add 'news', 'events' and
 * the other Places / Facilities sections here once their routes are built, or the sitemap would
 * list pages that 404.
 */
const SITEMAP_COLLECTIONS: { collection: LinkableCollection; where?: Where }[] = [
  { collection: 'pages' },
  { collection: 'news' },
  ...Object.values(SECTIONS).map((s) => ({
    collection: s.collection,
    where: { category: { in: [...s.categories] } } as Where,
  })),
]

type Media = Parameters<typeof shareImage>[0]

type Entry = {
  slug?: null | string
  category?: null | string
  updatedAt?: null | string
  seo?: { canonicalUrl?: null | string; image?: Media } | null
  featuredImage?: Media
  images?: Media[] | null
  layout?: unknown
}

/** Only what the sitemap needs; uploads are loaded (depth 1) for their addresses. */
const SELECT: Record<LinkableCollection, Record<string, true>> = {
  pages: { slug: true, updatedAt: true, seo: true, layout: true },
  news: { slug: true, updatedAt: true, seo: true, featuredImage: true },
  events: { slug: true, updatedAt: true, seo: true },
  places: { slug: true, category: true, updatedAt: true, seo: true, images: true },
  facilities: { slug: true, category: true, updatedAt: true, seo: true, images: true },
}

/** Photos shown on the page (share image first), for Google Images. At most five. */
const imagesOf = (collection: LinkableCollection, doc: Entry): string[] => {
  const own =
    collection === 'news'
      ? [doc.featuredImage]
      : collection === 'pages'
        ? [pageImage(doc.layout) as Media]
        : (doc.images ?? [])
  const urls = [doc.seo?.image, ...own].map((m) => shareImage(m)?.url).filter((u): u is string => Boolean(u))
  return [...new Set(urls)].slice(0, 5)
}

/** One URL per language, each listing the other languages (hreflang) for Google. */
const toUrls = (
  collection: LinkableCollection,
  doc: Entry,
  available: readonly Locale[] = locales,
): MetadataRoute.Sitemap => {
  const slug = doc.slug
  if (!slug || available.length === 0) return []
  const url = (locale: Locale) => absoluteUrl(docPath(collection, slug, locale, doc.category))
  const languages = {
    ...Object.fromEntries(available.map((l) => [localeTags[l], url(l)])),
    'x-default': url(available.includes(defaultLocale) ? defaultLocale : available[0]!),
  }
  const images = imagesOf(collection, doc)
  return available.map((locale) => ({
    url: url(locale),
    lastModified: doc.updatedAt ?? undefined,
    alternates: { languages },
    ...(images.length && { images }),
  }))
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (isHiddenFromSearch(await getSiteSettings(defaultLocale))) return []

  const payload = await getPayload({ config })
  const lists = await Promise.all(
    SITEMAP_COLLECTIONS.map(async ({ collection, where: only }) => {
      const { docs } = await payload.find({
        collection,
        draft: false,
        overrideAccess: false,
        pagination: false,
        depth: 1,
        select: SELECT[collection] as never,
        sort: '-updatedAt',
        // Published, not hidden by the editor, and not pointing its canonical elsewhere.
        where: {
          and: [
            // News has its own status field (no Payload drafts); the rest use _status.
            collection === 'news'
              ? { status: { equals: 'published' } }
              : { _status: { equals: 'published' } },
            ...(only ? [only] : []),
            // Older rows have no value yet (NULL), which `not_equals: true` would skip.
            {
              or: [{ 'seo.noindex': { equals: false } }, { 'seo.noindex': { exists: false } }],
            },
            {
              or: [
                { 'seo.canonicalUrl': { exists: false } },
                { 'seo.canonicalUrl': { equals: '' } },
              ],
            },
          ],
        },
      })
      const rows = docs as unknown as (Entry & { id: number })[]
      // Entries without a name/headline in a language are not shown there: leave those out.
      const named =
        collection === 'places' || collection === 'facilities' || collection === 'news'
          ? await getNamedLocales(
              collection,
              rows.map((d) => d.id),
            )
          : null
      return rows.flatMap((doc) => toUrls(collection, doc, named ? (named.get(doc.id) ?? []) : locales))
    }),
  )
  return lists.flat()
}
