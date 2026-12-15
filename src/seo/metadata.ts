import 'server-only'

import type { Metadata } from 'next'
import { draftMode } from 'next/headers'

import { defaultLocale, hreflangCodes, locales, type Locale } from '@/i18n/config'
import type { Media, SiteSetting } from '@/payload-types'
import { getSiteSettings } from '@/utilities/queries'
import { docPath, HOME_SLUG } from '@/utilities/routes'
import { absoluteUrl, getSiteUrl } from '@/utilities/siteUrl'

import {
  docDescription,
  docImage,
  docTitle,
  tidy,
  withSiteName,
  type SeoCollection,
  type SeoDoc,
} from './documents'

/** Open Graph locale names (underscore, unlike hreflang's `kn-IN`). */
const OG_LOCALE: Record<Locale, string> = { kn: 'kn_IN', en: 'en_IN' }

/**
 * Hidden from search engines: Site Settings › "Hide the whole site", or any Vercel deployment
 * other than production (preview links must never be indexed).
 */
export const isHiddenFromSearch = (settings: Pick<SiteSetting, 'hideFromSearchEngines'>) =>
  Boolean(settings.hideFromSearchEngines) ||
  (Boolean(process.env.VERCEL_ENV) && process.env.VERCEL_ENV !== 'production')

/** Robots meta: indexable pages allow large image previews and full snippets. */
const robots = (index: boolean, follow = index): Metadata['robots'] => ({
  index,
  follow,
  ...(index && {
    googleBot: {
      index,
      follow,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  }),
})

/** Share image from an upload: the largest generated size, else the original. Ids are skipped. */
export const shareImage = (media: Media | number | string | null | undefined) => {
  if (!media || typeof media !== 'object') return undefined
  const size = media.sizes?.hero?.url ? media.sizes.hero : undefined
  const url = size?.url || media.url
  if (!url) return undefined
  return {
    url: absoluteUrl(url),
    width: (size ? size.width : media.width) ?? undefined,
    height: (size ? size.height : media.height) ?? undefined,
    alt: media.alt || undefined,
  }
}

/**
 * One hreflang link per language the page exists in, plus x-default: the default language's
 * version (where `/` redirects), or the only language there is. Shared with the sitemap.
 */
export const languageAlternates = (
  pathFor: (locale: Locale) => string,
  available: readonly Locale[] = locales,
): Record<string, string> =>
  available.length === 0
    ? {}
    : {
        ...Object.fromEntries(available.map((l) => [hreflangCodes[l], absoluteUrl(pathFor(l))])),
        'x-default': absoluteUrl(pathFor(available.includes(defaultLocale) ? defaultLocale : available[0]!)),
      }

/**
 * Metadata for a CMS document page: title, description, canonical + hreflang, robots, Open Graph
 * and X card. Empty SEO fields fall back to the document's own title, summary and photo, then to
 * Site Settings.
 */
export const generateMeta = async ({
  collection,
  doc,
  locale,
  availableLocales,
}: {
  collection: SeoCollection
  doc: SeoDoc | null | undefined
  locale: Locale
  /** Languages the document exists in (default: all). Language links list only these. */
  availableLocales?: readonly Locale[]
}): Promise<Metadata> => {
  // Missing document: the page renders notFound(), and Next.js adds the one "noindex" tag.
  if (!doc?.slug) return {}

  const [{ isEnabled: draft }, settings] = await Promise.all([draftMode(), getSiteSettings(locale)])
  const seo = doc.seo ?? {}
  const siteName = settings.siteName ?? ''
  const slug = doc.slug

  // The homepage is titled with the site name unless the editor set an SEO title.
  const isHome = collection === 'pages' && slug === HOME_SLUG
  const ownTitle = isHome ? undefined : docTitle(collection, doc)
  const title = withSiteName(tidy(seo.title || ownTitle || siteName), siteName)
  const description = tidy(
    seo.description || docDescription(collection, doc) || settings.siteDescription || '',
  )
  const image =
    shareImage(seo.image) ??
    shareImage(docImage(collection, doc)) ??
    shareImage(settings.ogImageDefault)

  const pathFor = (l: Locale) => docPath(collection, slug, l, doc.category)
  const url = absoluteUrl(pathFor(locale))
  const canonical = seo.canonicalUrl ? absoluteUrl(seo.canonicalUrl) : url
  const index = !draft && !isHiddenFromSearch(settings) && !seo.noindex
  const isArticle = collection === 'news'

  return {
    title: { absolute: title },
    ...(description && { description }),
    alternates: {
      canonical,
      // A page copied from elsewhere points at the original; it has no language versions.
      ...(!seo.canonicalUrl && { languages: languageAlternates(pathFor, availableLocales) }),
    },
    robots: robots(index, !draft && !isHiddenFromSearch(settings)),
    openGraph: {
      type: isArticle ? 'article' : 'website',
      siteName,
      locale: OG_LOCALE[locale],
      alternateLocale: (availableLocales ?? locales)
        .filter((l) => l !== locale)
        .map((l) => OG_LOCALE[l]),
      url: canonical,
      title,
      ...(description && { description }),
      ...(image && { images: [image] }),
      ...(isArticle && {
        publishedTime: doc.publishedAt ?? undefined,
        modifiedTime: doc.updatedAt ?? undefined,
      }),
    },
    twitter: {
      card: image ? 'summary_large_image' : 'summary',
      title,
      ...(description && { description }),
      ...(image && { images: [image.url] }),
    },
  }
}

/** Site-wide defaults for the locale layout; each page's metadata overrides these. */
export const generateSiteMeta = async (locale: Locale): Promise<Metadata> => {
  const settings = await getSiteSettings(locale)
  const siteName = settings.siteName ?? ''
  const description = settings.siteDescription ?? undefined
  const image = shareImage(settings.ogImageDefault)
  const index = !isHiddenFromSearch(settings)

  return {
    metadataBase: new URL(getSiteUrl()),
    title: { default: siteName, template: `%s | ${siteName}` },
    description,
    // Only "noindex" is site-wide (hidden site, Preview). Each indexable page states its own
    // robots; a default "index" here would also land on 404 pages next to Next.js's "noindex".
    ...(!index && { robots: robots(false) }),
    openGraph: {
      type: 'website',
      siteName,
      locale: OG_LOCALE[locale],
      description,
      ...(image && { images: [image] }),
    },
    twitter: { card: image ? 'summary_large_image' : 'summary' },
    // Installable app (src/pwa): this language's manifest, icons, and the iPhone home-screen app.
    manifest: `/${locale}/manifest.webmanifest`,
    icons: {
      icon: [
        { url: '/icons/icon.svg', type: 'image/svg+xml' },
        { url: '/icons/icon-32.png', sizes: '32x32', type: 'image/png' },
      ],
      apple: [{ url: '/apple-touch-icon.png', sizes: '180x180' }],
    },
    appleWebApp: {
      capable: true,
      title: settings.installApp?.appName || siteName,
      statusBarStyle: 'default',
    },
    verification: {
      google: settings.googleSiteVerification || undefined,
      other: settings.bingSiteVerification
        ? { 'msvalidate.01': settings.bingSiteVerification }
        : undefined,
    },
  }
}

/**
 * Metadata for a public page built in code (not a CMS document): canonical + hreflang for the
 * languages it exists in, robots, Open Graph. `noindex` keeps a page reachable but out of search
 * (search results, expired notices). Title and description come from the page's own texts.
 */
export const routeMeta = async ({
  locale,
  pathFor,
  title,
  description,
  availableLocales = locales,
  noindex = false,
  type = 'website',
}: {
  locale: Locale
  pathFor: (locale: Locale) => string
  title?: string | null
  description?: string | null
  availableLocales?: readonly Locale[]
  noindex?: boolean
  type?: 'website' | 'article'
}): Promise<Metadata> => {
  const settings = await getSiteSettings(locale)
  const hidden = isHiddenFromSearch(settings)
  const url = absoluteUrl(pathFor(locale))
  const text = tidy(description ?? '') || undefined
  const image = shareImage(settings.ogImageDefault)
  return {
    ...(title && { title }),
    ...(text && { description: text }),
    alternates: { canonical: url, languages: languageAlternates(pathFor, availableLocales) },
    robots: robots(!hidden && !noindex, !hidden),
    openGraph: {
      type,
      siteName: settings.siteName ?? undefined,
      locale: OG_LOCALE[locale],
      alternateLocale: availableLocales.filter((l) => l !== locale).map((l) => OG_LOCALE[l]),
      url,
      ...(title && { title }),
      ...(text && { description: text }),
      ...(image && { images: [image] }),
    },
  }
}
