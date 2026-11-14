import { localeTags, type Locale } from '@/i18n/config'
import type { SiteSetting, VillageProfile } from '@/payload-types'
import { absoluteUrl, getSiteUrl } from '@/utilities/siteUrl'

import { shareImage } from './metadata'

/**
 * Structured data (schema.org JSON-LD) so search engines understand what the site is about.
 * Check a page with https://search.google.com/test/rich-results.
 */
export type JsonLdNode = Record<string, unknown>

const homeUrl = (locale: Locale) => absoluteUrl(`/${locale}`)
const websiteId = () => `${getSiteUrl()}/#website`
const villageId = () => `${getSiteUrl()}/#village`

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
})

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
