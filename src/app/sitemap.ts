import config from '@payload-config'
import type { MetadataRoute } from 'next'
import { getPayload, type Where } from 'payload'

import { defaultLocale, locales, type Locale } from '@/i18n/config'
import { EXTERNAL_ORIGINS } from '@/collections/news/options'
import { SECTIONS } from '@/components/places/sections'
import { announcementPath, announcementsPath } from '@/lib/development/announcements'
import { meetingPath, meetingsPath } from '@/lib/development/meetings'
import { projectPath, projectsPath } from '@/lib/development/paths'
import { projectReference } from '@/lib/development/projects'
import { titledLocales, type TitledCollection } from '@/seo/availability'
import { pageImage } from '@/seo/documents'
import { isHiddenFromSearch, languageAlternates, shareImage } from '@/seo/metadata'
import { getNamedLocales, getSiteSettings } from '@/utilities/queries'
import { docPath, type LinkableCollection } from '@/utilities/routes'
import { absoluteUrl } from '@/utilities/siteUrl'

// Read on every request: always the published content, and it follows
// Site Settings › "Hide the whole site" without a deploy.
export const dynamic = 'force-dynamic'

/**
 * Collections (and categories) whose detail pages exist on the site. A collection added to
 * LINKABLE_COLLECTIONS goes here only once its route is built, or the sitemap would list 404s.
 */
const SITEMAP_COLLECTIONS: { collection: LinkableCollection; where?: Where }[] = [
  { collection: 'pages' },
  // NIRNA's own reporting only: imported news (other publishers' articles) is not indexed.
  { collection: 'news', where: { newsOrigin: { not_in: [...EXTERNAL_ORIGINS] } } },
  { collection: 'events' },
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
  events: { slug: true, updatedAt: true, seo: true, images: true },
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
  const path = (locale: Locale) => docPath(collection, slug, locale, doc.category)
  const url = (locale: Locale) => absoluteUrl(path(locale))
  const languages = languageAlternates(path, available)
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
        collection === 'places' || collection === 'facilities' || collection === 'news' || collection === 'events'
          ? await getNamedLocales(
              collection,
              rows.map((d) => d.id),
            )
          : null
      return rows.flatMap((doc) => toUrls(collection, doc, named ? (named.get(doc.id) ?? []) : locales))
    }),
  )
  return [...lists.flat(), ...(await developmentUrls(payload))]
}

/** One entry per language, each listing the languages the page exists in (hreflang). */
const pathUrls = (
  pathFor: (locale: Locale) => string,
  available: readonly Locale[],
  lastModified?: null | string,
): MetadataRoute.Sitemap => {
  const languages = languageAlternates(pathFor, available)
  return available.map((locale) => ({
    url: absoluteUrl(pathFor(locale)),
    ...(lastModified && { lastModified }),
    alternates: { languages },
  }))
}

type Payload = Awaited<ReturnType<typeof getPayload>>
type Row = { id: number; slug?: null | string; createdAt: string; updatedAt: string }

/**
 * Village development (Phase 3): the projects, finance, Gram Sabha and announcement pages and each
 * published record, in the languages it has a title in. Read with public access: unpublished
 * projects and meetings, notices not yet live and unapproved finance entries are never listed.
 * Expired announcements stay readable on the site for the record but are not listed (or indexed).
 */
const developmentUrls = async (payload: Payload): Promise<MetadataRoute.Sitemap> => {
  const now = new Date().toISOString()
  const find = async (collection: TitledCollection | 'fund-transactions', where: Where) =>
    (
      await payload.find({
        collection,
        where,
        overrideAccess: false,
        user: null,
        depth: 0,
        pagination: false,
        sort: '-updatedAt',
        select: { slug: true, createdAt: true, updatedAt: true } as never,
      })
    ).docs as unknown as Row[]
  const published: Where = { _status: { equals: 'published' } }
  const [projects, meetings, announcements, finance] = await Promise.all([
    find('development-projects', published),
    find('meetings', published),
    find('announcements', {
      and: [published, { liveFrom: { less_than_equal: now } }, { or: [{ expiresAt: { exists: false } }, { expiresAt: { greater_than: now } }] }],
    }),
    find('fund-transactions', {}),
  ])
  const [projectLangs, meetingLangs, announcementLangs] = await Promise.all([
    titledLocales('development-projects', projects.map((d) => d.id)),
    titledLocales('meetings', meetings.map((d) => d.id)),
    titledLocales('announcements', announcements.map((d) => d.id)),
  ])
  // A list changes when one of its records does: its newest record's date (none: no date).
  const newest = (rows: Row[]) => rows[0]?.updatedAt
  return [
    ...pathUrls(projectsPath, locales, newest(projects)),
    ...pathUrls((l) => `/${l}/development/finance`, locales, newest(finance)),
    ...pathUrls(meetingsPath, locales, newest(meetings)),
    ...pathUrls(announcementsPath, locales, newest(announcements)),
    ...projects.flatMap((d) =>
      pathUrls((l) => projectPath(l, projectReference(d.id, d.createdAt)), projectLangs.get(d.id) ?? [], d.updatedAt),
    ),
    ...meetings.flatMap((d) => (d.slug ? pathUrls((l) => meetingPath(l, d.slug!), meetingLangs.get(d.id) ?? [], d.updatedAt) : [])),
    ...announcements.flatMap((d) =>
      d.slug ? pathUrls((l) => announcementPath(l, d.slug!), announcementLangs.get(d.id) ?? [], d.updatedAt) : [],
    ),
  ]
}
