import { localeTags, type Locale } from '@/i18n/config'
import type { Event, Facility, News, Place, SiteSetting, VillageProfile } from '@/payload-types'
import { docPath } from '@/utilities/routes'
import { absoluteUrl, getSiteUrl } from '@/utilities/siteUrl'

import { clip, richTextToPlain, tidy } from './documents'
import { shareImage } from './metadata'

/**
 * Structured data (schema.org JSON-LD) so search engines understand what the site is about.
 * Check a page with https://search.google.com/test/rich-results.
 */
export type JsonLdNode = Record<string, unknown>

const homeUrl = (locale: Locale) => absoluteUrl(`/${locale}`)
const websiteId = () => `${getSiteUrl()}/#website`
const villageId = () => `${getSiteUrl()}/#village`
const organizationId = () => `${getSiteUrl()}/#organization`

/** One `@graph` document; empty entries are dropped. `<` is escaped so text can't close the tag. */
export const serializeJsonLd = (nodes: (JsonLdNode | null | undefined)[]) => {
  const graph = nodes.filter((node): node is JsonLdNode => Boolean(node))
  if (!graph.length) return null
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(
    /</g,
    '\\u003c',
  )
}

/** The website itself, in the page's language. */
export const websiteLd = (settings: SiteSetting, locale: Locale): JsonLdNode => ({
  '@type': 'WebSite',
  '@id': websiteId(),
  url: homeUrl(locale),
  name: settings.siteName ?? undefined,
  description: settings.siteDescription ?? undefined,
  inLanguage: localeTags[locale],
  about: { '@id': villageId() },
  publisher: { '@id': organizationId() },
})

/** Who publishes the site (and its news): its name, address and — once uploaded — its logo. */
export const organizationLd = (settings: SiteSetting, locale: Locale): JsonLdNode | null => {
  if (!settings.siteName) return null
  const logo = shareImage(settings.logo)
  return {
    '@type': 'Organization',
    '@id': organizationId(),
    name: settings.siteName,
    url: homeUrl(locale),
    ...(logo && { logo: { '@type': 'ImageObject', url: logo.url, width: logo.width, height: logo.height } }),
  }
}

/** The village as a place: name, district/state and, once verified, its map centre. */
export const villageLd = (profile: VillageProfile, locale: Locale): JsonLdNode | null => {
  if (!profile.name) return null
  const verified =
    profile.mapCenterVerified &&
    profile.mapCenterLatitude != null &&
    profile.mapCenterLongitude != null
  const image = shareImage(profile.coverImage)
  return {
    '@type': 'Place',
    '@id': villageId(),
    name: profile.name,
    description: profile.shortDescription ?? undefined,
    url: homeUrl(locale),
    ...(image && { image: image.url }),
    address: {
      '@type': 'PostalAddress',
      addressLocality: profile.name,
      addressRegion: [profile.district, profile.state].filter(Boolean).join(', ') || undefined,
      addressCountry: profile.country || 'IN',
    },
    ...(verified && {
      geo: {
        '@type': 'GeoCoordinates',
        latitude: profile.mapCenterLatitude,
        longitude: profile.mapCenterLongitude,
      },
    }),
  }
}

/** Breadcrumb trail, home first; `path` values are site paths such as `/kn/about`. */
export const breadcrumbLd = (items: { name: string; path: string }[]): JsonLdNode | null =>
  items.length < 2
    ? null
    : {
        '@type': 'BreadcrumbList',
        itemListElement: items.map((item, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: item.name,
          item: absoluteUrl(item.path),
        })),
      }

/** Up to three photos as full URLs (largest generated size), for Google's image-rich results. */
const photoUrls = (images: unknown): string[] =>
  (Array.isArray(images) ? images : [images])
    .map((image) => shareImage(image as Parameters<typeof shareImage>[0])?.url)
    .filter((url): url is string => Boolean(url))
    .slice(0, 3)

/**
 * A NIRNA news article (reporters' and the Super Admin's own reporting — never items collected
 * from other publishers, whose content isn't ours). Google: headline up to 110 characters.
 */
export const newsArticleLd = (doc: News, locale: Locale, siteName: string): JsonLdNode | null => {
  if (!doc.slug || !doc.title) return null
  const url = absoluteUrl(docPath('news', doc.slug, locale))
  const images = photoUrls(doc.featuredImage)
  return {
    '@type': 'NewsArticle',
    '@id': `${url}#article`,
    headline: clip(doc.title, 110),
    ...(doc.summary && { description: tidy(doc.summary) }),
    url,
    mainEntityOfPage: url,
    inLanguage: localeTags[locale],
    ...(doc.publishedAt && { datePublished: doc.publishedAt }),
    ...(doc.updatedAt && { dateModified: doc.updatedAt }),
    ...(images.length && { image: images }),
    author: doc.authorName
      ? { '@type': 'Person', name: doc.authorName }
      : { '@type': 'Organization', name: siteName, url: homeUrl(locale) },
    publisher: { '@id': organizationId() },
    isPartOf: { '@id': websiteId() },
    ...(doc.coverageLocation === 'nirna' && { about: { '@id': villageId() } }),
  }
}

/** schema.org type for each Places / Facilities category (what search engines understand). */
const PLACE_TYPES: Record<string, string> = {
  temple: 'PlaceOfWorship',
  historical: 'LandmarksOrHistoricalBuildings',
  landmark: 'LandmarksOrHistoricalBuildings',
  public: 'Place',
  'government-school': 'School',
  'private-school': 'School',
  college: 'CollegeOrUniversity',
  'government-hospital': 'Hospital',
  'private-hospital': 'Hospital',
  clinic: 'MedicalClinic',
  bank: 'BankOrCreditUnion',
  'bus-stop': 'BusStop',
  'public-facility': 'CivicStructure',
  'government-office': 'GovernmentOffice',
  'other-service': 'Place',
}

/**
 * A place or facility page. Only what the page itself shows: contact details and address only
 * once an administrator has verified the record, and the map position only when the
 * coordinates are verified (never guessed — requirements §5.5).
 */
export const placeLd = (
  collection: 'places' | 'facilities',
  doc: Place | Facility,
  locale: Locale,
): JsonLdNode | null => {
  if (!doc.slug || !doc.name) return null
  const url = absoluteUrl(docPath(collection, doc.slug, locale, doc.category))
  const verified = doc.verificationStatus === 'verified'
  const contact = collection === 'places' ? (doc as Place).contact : (doc as Facility)
  const phone = contact?.phone?.trim()
  const email = contact?.email?.trim()
  const address = doc.address ? tidy(doc.address.replace(/\s*\n+\s*/g, ', ')) : undefined
  const images = photoUrls(doc.images)
  const geo = doc.coordinatesVerified && doc.latitude != null && doc.longitude != null
  return {
    '@type': PLACE_TYPES[doc.category] ?? 'Place',
    '@id': `${url}#place`,
    name: doc.name,
    url,
    ...(doc.summary && { description: tidy(doc.summary) }),
    ...(images.length && { image: images }),
    containedInPlace: { '@id': villageId() },
    ...(verified &&
      (address || doc.locality) && {
        address: {
          '@type': 'PostalAddress',
          ...(address && { streetAddress: address }),
          ...(doc.locality && { addressLocality: tidy(doc.locality) }),
          addressCountry: 'IN',
        },
      }),
    ...(verified && phone && { telephone: phone }),
    ...(verified && email && { email }),
    ...(geo && { geo: { '@type': 'GeoCoordinates', latitude: doc.latitude, longitude: doc.longitude } }),
  }
}

/**
 * A village event (festival, camp, meeting). Location: the linked Place when there is one (its
 * page describes it), else the location text, else the village itself.
 */
export const eventLd = (doc: Event, locale: Locale): JsonLdNode | null => {
  if (!doc.slug || !doc.name || !doc.startDate) return null
  const url = absoluteUrl(docPath('events', doc.slug, locale))
  const place = doc.place && typeof doc.place === 'object' ? doc.place : undefined
  const description = richTextToPlain(doc.description)
  const images = photoUrls(doc.images)
  const location: JsonLdNode =
    place?.slug && place.name
      ? {
          '@type': 'Place',
          name: tidy(place.name),
          url: absoluteUrl(docPath('places', place.slug, locale, place.category)),
          containedInPlace: { '@id': villageId() },
        }
      : doc.location
        ? { '@type': 'Place', name: tidy(doc.location), containedInPlace: { '@id': villageId() } }
        : { '@id': villageId() }
  return {
    '@type': 'Event',
    '@id': `${url}#event`,
    name: tidy(doc.name),
    url,
    inLanguage: localeTags[locale],
    startDate: doc.startDate,
    ...(doc.endDate && { endDate: doc.endDate }),
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    eventStatus: 'https://schema.org/EventScheduled',
    location,
    ...(description && { description: clip(description, 300) }),
    ...(images.length && { image: images }),
    organizer: { '@id': organizationId() },
  }
}
