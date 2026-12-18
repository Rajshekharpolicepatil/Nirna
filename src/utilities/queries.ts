import 'server-only'

import config from '@payload-config'
import { getPayload, type Where } from 'payload'
import { cache } from 'react'

import { locales, type Locale } from '@/i18n/config'
import { getPreviewUser } from '@/utilities/preview'

/**
 * Public data access for the website. Every query runs with `overrideAccess: false` and no
 * user, so Payload applies the PUBLIC access rules — only published content is returned.
 * `cache()` de-duplicates identical calls within one render (layout + page + blocks).
 */
const getPayloadClient = cache(async () => getPayload({ config }))

const publicQuery = { overrideAccess: false, fallbackLocale: false } as const

/**
 * Public rules, except in an editor's preview (draft mode, Super Admin signed in): then the
 * latest draft, read with that editor's access. See `utilities/preview.ts`.
 */
const previewableQuery = async () => {
  const user = await getPreviewUser()
  return user ? { ...publicQuery, draft: true, user } : publicQuery
}

export const getSiteSettings = cache(async (locale: Locale) =>
  (await getPayloadClient()).findGlobal({
    slug: 'site-settings',
    locale,
    depth: 1,
    ...publicQuery,
  }),
)

export const getHeader = cache(async (locale: Locale) =>
  (await getPayloadClient()).findGlobal({ slug: 'header', locale, depth: 1, ...publicQuery }),
)

export const getFooter = cache(async (locale: Locale) =>
  (await getPayloadClient()).findGlobal({ slug: 'footer', locale, depth: 1, ...publicQuery }),
)

export const getVillageProfile = cache(async (locale: Locale) =>
  (await getPayloadClient()).findGlobal({
    slug: 'village-profile',
    locale,
    depth: 1,
    ...publicQuery,
  }),
)

export const getPageBySlug = cache(async (slug: string, locale: Locale) => {
  const result = await (
    await getPayloadClient()
  ).find({
    collection: 'pages',
    where: { slug: { equals: slug } },
    locale,
    depth: 2,
    limit: 1,
    pagination: false,
    ...(await previewableQuery()),
  })
  return result.docs[0] ?? null
})

export const getPublishedPageSlugs = cache(async () => {
  const result = await (
    await getPayloadClient()
  ).find({
    collection: 'pages',
    depth: 0,
    limit: 200,
    pagination: false,
    select: { slug: true },
    ...publicQuery,
  })
  return result.docs.map((doc) => doc.slug)
})

export const getPlaces = cache(
  async (locale: Locale, options: { featuredOnly?: boolean; ids?: number[]; limit: number }) => {
    const where: Where = options.ids?.length
      ? { id: { in: options.ids } }
      : options.featuredOnly
        ? { featured: { equals: true } }
        : {}
    const result = await (
      await getPayloadClient()
    ).find({
      collection: 'places',
      where,
      locale,
      depth: 1,
      limit: options.limit,
      sort: ['sortOrder', 'createdAt'],
      ...publicQuery,
    })
    if (!options.ids?.length) return result.docs
    // Keep the editor's chosen order.
    const byId = new Map(result.docs.map((doc) => [doc.id, doc]))
    return options.ids.map((id) => byId.get(id)).filter((doc) => doc !== undefined)
  },
)

/** The other language's names, for the small second line on place cards. */
export const getDocNames = cache(
  async (collection: 'places' | 'facilities' | 'news' | 'events', locale: Locale, ids: number[]) => {
    if (!ids.length) return new Map<number, string>()
    const payload = await getPayloadClient()
    const common = {
      where: { id: { in: ids } },
      locale,
      depth: 0,
      limit: ids.length,
      ...publicQuery,
    }
    if (collection === 'news') {
      const r = await payload.find({ collection: 'news', select: { title: true }, ...common })
      return new Map(r.docs.map((doc) => [doc.id, doc.title ?? '']))
    }
    const r = await payload.find({ collection, select: { name: true }, ...common })
    return new Map(r.docs.map((doc) => [doc.id, doc.name]))
  },
)

export const getPlaceNames = (locale: Locale, ids: number[]) => getDocNames('places', locale, ids)

/**
 * Languages each document has a name in (entries are not shown in a language without a name,
 * so sitemaps and language links must leave those addresses out).
 */
export const getNamedLocales = async (
  collection: 'places' | 'facilities' | 'news' | 'events',
  ids: number[],
): Promise<Map<number, Locale[]>> => {
  const result = new Map<number, Locale[]>(ids.map((id) => [id, []]))
  for (const locale of locales) {
    const names = await getDocNames(collection, locale, ids)
    for (const [id, name] of names) if (name) result.get(id)?.push(locale)
  }
  return result
}

/** Published Places or Facilities in the given categories (all when empty), for directories. */
export const getDirectoryEntries = cache(
  async <C extends 'places' | 'facilities'>(
    collection: C,
    categories: string[],
    locale: Locale,
  ) => {
    const result = await (
      await getPayloadClient()
    ).find<C, Record<string, never>>({
      collection,
      where: categories.length ? { category: { in: categories } } : {},
      locale,
      depth: 1,
      limit: 200,
      pagination: false,
      sort: collection === 'places' ? ['sortOrder', 'name'] : 'name',
      ...publicQuery,
    })
    return result.docs
  },
)

/** A few other published entries of a section (detail pages: "Other temples"…). */
export const getRelatedEntries = cache(
  async (
    collection: 'places' | 'facilities',
    categories: string[],
    excludeId: number,
    locale: Locale,
    limit: number,
  ) => {
    const payload = await getPayloadClient()
    const where: Where = {
      and: [
        { category: { in: categories } },
        { id: { not_equals: excludeId } },
        // Only entries with a name in this language (no fallback to the other one).
        { name: { exists: true } },
      ],
    }
    const options = { where, locale, depth: 1, limit, ...publicQuery }
    const result =
      collection === 'places'
        ? await payload.find({ collection: 'places', ...options, sort: ['sortOrder', 'createdAt'] })
        : await payload.find({ collection: 'facilities', ...options, sort: 'createdAt' })
    return result.docs
  },
)

/** One Place / Facility by slug (latest draft in an editor's preview). */
export const getDocBySlug = cache(
  async (collection: 'places' | 'facilities', slug: string, locale: Locale) => {
    const payload = await getPayloadClient()
    const options = {
      where: { slug: { equals: slug } },
      locale,
      depth: 1,
      limit: 1,
      pagination: false,
      ...(await previewableQuery()),
    } as const
    const result =
      collection === 'places'
        ? await payload.find({ collection: 'places', ...options })
        : await payload.find({ collection: 'facilities', ...options })
    return result.docs[0] ?? null
  },
)

/** One event by its address (published only, or the latest draft in an editor's preview). */
export const getEventBySlug = cache(async (slug: string, locale: Locale) => {
  const result = await (
    await getPayloadClient()
  ).find({
    collection: 'events',
    where: { slug: { equals: slug } },
    locale,
    depth: 1,
    limit: 1,
    pagination: false,
    ...(await previewableQuery()),
  })
  return result.docs[0] ?? null
})

/** Slugs of published events, for static generation. */
export const getEventSlugs = cache(async () => {
  const result = await (
    await getPayloadClient()
  ).find({
    collection: 'events',
    depth: 0,
    limit: 500,
    pagination: false,
    select: { slug: true },
    ...publicQuery,
  })
  return result.docs.map((doc) => doc.slug)
})

/** Slugs of published Places / Facilities in some categories, for static generation. */
export const getSlugs = cache(async (collection: 'places' | 'facilities', categories: string[]) => {
  const result = await (
    await getPayloadClient()
  ).find({
    collection,
    where: { category: { in: categories } },
    depth: 0,
    limit: 500,
    pagination: false,
    select: { slug: true },
    ...publicQuery,
  })
  return result.docs.map((doc) => doc.slug)
})

export const getLatestNews = cache(async (locale: Locale, limit: number) => {
  const result = await (
    await getPayloadClient()
  ).find({
    collection: 'news',
    locale,
    depth: 0,
    limit,
    // Only articles that have a headline in this language (no fallback), so the card fills up.
    where: { title: { exists: true } },
    sort: '-publishedAt',
    select: { title: true, slug: true, publishedAt: true },
    ...publicQuery,
  })
  return result.docs
})

/** Published map markers are verified by validation, so a count is all the preview needs. */
export const countMapLocations = cache(async () => {
  const result = await (
    await getPayloadClient()
  ).count({ collection: 'map-locations', ...publicQuery })
  return result.totalDocs
})

/**
 * Markers for the village map: PUBLISHED map locations only (publishing requires verified
 * coordinates), with the linked Place/Facility populated for its slug and first photo.
 */
export const getMapLocations = cache(async (locale: Locale) => {
  const result = await (
    await getPayloadClient()
  ).find({
    collection: 'map-locations',
    locale,
    depth: 2,
    limit: 500,
    pagination: false,
    sort: 'name',
    ...publicQuery,
  })
  return result.docs
})

/**
 * Published Places / Facilities whose coordinates are marked VERIFIED — shown on the village map
 * automatically, so a location is entered once (on its Place/Facility) instead of twice.
 */
export const getVerifiedPlaces = cache(async (locale: Locale) => {
  const result = await (
    await getPayloadClient()
  ).find({
    collection: 'places',
    where: { coordinatesVerified: { equals: true } },
    locale,
    depth: 1,
    limit: 500,
    pagination: false,
    sort: ['sortOrder', 'createdAt'],
    ...publicQuery,
  })
  return result.docs
})

export const getVerifiedFacilities = cache(async (locale: Locale) => {
  const result = await (
    await getPayloadClient()
  ).find({
    collection: 'facilities',
    where: { coordinatesVerified: { equals: true } },
    locale,
    depth: 1,
    limit: 500,
    pagination: false,
    sort: 'createdAt',
    ...publicQuery,
  })
  return result.docs
})

/**
 * Verified coordinates of a Place/Facility's PUBLISHED map location (publishing one requires
 * verified coordinates). Detail pages fall back to these when the Place/Facility has none of its
 * own, so "Get Directions" shows wherever the village map shows the marker.
 */
export const getMapLocationCoords = cache(
  async (collection: 'places' | 'facilities', id: number): Promise<[number, number] | undefined> => {
    const field = collection === 'places' ? 'place' : 'facility'
    const result = await (
      await getPayloadClient()
    ).find({
      collection: 'map-locations',
      where: { [field]: { equals: id }, coordinatesVerified: { equals: true } },
      depth: 0,
      limit: 1,
      sort: '-updatedAt',
      // coordinatesVerified too: the coordinates are only readable alongside it (field access).
      select: { latitude: true, longitude: true, coordinatesVerified: true },
      ...publicQuery,
    })
    const loc = result.docs[0]
    return loc && loc.latitude != null && loc.longitude != null ? [loc.latitude, loc.longitude] : undefined
  },
)

/** Minimal fields for counting map markers (homepage card): depth 0, no photos. */
export const getMapPointRefs = cache(async (locale: Locale) => {
  const payload = await getPayloadClient()
  const coords = { latitude: true, longitude: true, coordinatesVerified: true, name: true } as const
  const [locations, places, facilities] = await Promise.all([
    payload.find({
      collection: 'map-locations',
      locale,
      depth: 0,
      pagination: false,
      select: { ...coords, place: true, facility: true },
      ...publicQuery,
    }),
    payload.find({
      collection: 'places',
      where: { coordinatesVerified: { equals: true } },
      locale,
      depth: 0,
      pagination: false,
      select: coords,
      ...publicQuery,
    }),
    payload.find({
      collection: 'facilities',
      where: { coordinatesVerified: { equals: true } },
      locale,
      depth: 0,
      pagination: false,
      select: coords,
      ...publicQuery,
    }),
  ])
  return { locations: locations.docs, places: places.docs, facilities: facilities.docs }
})

/**
 * Development projects for the map (Phase 3, D14): published (public access) with verified
 * coordinates, with only what a marker needs. `withImage` adds the cover photo (map page).
 */
export const getMapProjects = cache(async (locale: Locale, withImage: boolean) => {
  const result = await (await getPayloadClient()).find({
    collection: 'development-projects',
    where: { coordinatesVerified: { equals: true } },
    locale,
    depth: withImage ? 1 : 0,
    limit: 500,
    pagination: false,
    select: { title: true, summary: true, latitude: true, longitude: true, coordinatesVerified: true, createdAt: true, _status: true, ...(withImage ? { coverImage: true } : {}) },
    ...publicQuery,
  })
  return result.docs
})

/**
 * Places and Facilities featured on the Places overview. Published AND verified only (the
 * section promises verified places); Places use their own tick, separate from the homepage one.
 */
export const getFeaturedLocations = cache(async (locale: Locale, limit: number) => {
  const payload = await getPayloadClient()
  const verified: Where = { verificationStatus: { equals: 'verified' } }
  const [places, facilities] = await Promise.all([
    payload.find({
      collection: 'places',
      where: { and: [{ featuredOnOverview: { equals: true } }, verified] },
      locale,
      depth: 1,
      limit,
      sort: ['sortOrder', 'createdAt'],
      ...publicQuery,
    }),
    payload.find({
      collection: 'facilities',
      where: { and: [{ featured: { equals: true } }, verified] },
      locale,
      depth: 1,
      limit,
      sort: 'createdAt',
      ...publicQuery,
    }),
  ])
  return { places: places.docs, facilities: facilities.docs }
})

/**
 * Published important phone numbers, in group order then "Order in its group". A number with no
 * words in this language yet shows the other language's words rather than being left out: a
 * phone number is too important to hide.
 */
export const getImportantContacts = cache(async (locale: Locale) =>
  (
    await (
      await getPayloadClient()
    ).find({
      collection: 'important-contacts',
      locale,
      depth: 0,
      limit: 200,
      pagination: false,
      sort: ['order', 'role'],
      ...publicQuery,
      fallbackLocale: locales.find((l) => l !== locale) ?? false,
    })
  ).docs,
)
