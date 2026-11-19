import type { GenerateDescription, GenerateImage, GenerateTitle, GenerateURL } from '@payloadcms/plugin-seo/types'
import type { PayloadRequest } from 'payload'

import { defaultLocale, isLocale, type Locale } from '@/i18n/config'
import { docPath, HOME_SLUG, isLinkableCollection } from '@/utilities/routes'
import { absoluteUrl, getSiteUrl } from '@/utilities/siteUrl'

import { clip, docDescription, docImage, docTitle, type SeoDoc, tidy, withSiteName } from './documents'

/**
 * The "Auto-generate" buttons of the admin's SEO section (official Payload SEO plugin). Each one
 * fills its field from what the editor has typed so far, in the language being edited — the same
 * fallbacks the website uses when the field is left empty (`metadata.ts`), so what the preview
 * shows is what Google gets.
 *
 * The plugin calls these only for a signed-in admin account that may see (or create) the record.
 */

/** Google's ideal description length, as the plugin's length guide shows it (100–150). */
const DESCRIPTION_MAX = 150

const languageOf = (locale?: string): Locale => (isLocale(locale) ? locale : defaultLocale)

const siteSettingsIn = (req: PayloadRequest, locale: Locale) =>
  req.payload.findGlobal({ slug: 'site-settings', locale, depth: 0, req })

/** The homepage has no title, summary or photo of its own: the website uses Site Settings. */
const isHome = (collectionSlug: string, doc: SeoDoc) => collectionSlug === 'pages' && doc.slug === HOME_SLUG

const idOf = (value: unknown): number | string =>
  value && typeof value === 'object' && 'id' in value ? (value as { id: number | string }).id : ((value as number | string | null | undefined) ?? '')

/** "Temple name | Site name" (the site name only where it fits, as on the website). */
export const generateTitle: GenerateTitle<SeoDoc> = async ({ collectionSlug, doc, locale, req }) => {
  if (!collectionSlug || !isLinkableCollection(collectionSlug) || !doc) return ''
  const siteName = (await siteSettingsIn(req, languageOf(locale))).siteName ?? ''
  const title = tidy((isHome(collectionSlug, doc) ? undefined : docTitle(collectionSlug, doc)) || siteName)
  return title ? withSiteName(title, siteName) : ''
}

/** The summary, or the start of the description / page introduction, cut at a word. */
export const generateDescription: GenerateDescription<SeoDoc> = async ({ collectionSlug, doc, locale, req }) => {
  if (!collectionSlug || !isLinkableCollection(collectionSlug) || !doc) return ''
  if (isHome(collectionSlug, doc)) {
    const { siteDescription } = await siteSettingsIn(req, languageOf(locale))
    return siteDescription ? clip(siteDescription, DESCRIPTION_MAX) : ''
  }
  return docDescription(collectionSlug, doc, DESCRIPTION_MAX) ?? ''
}

/** The featured image or first photo (News: featured image; Pages: first block photo). */
export const generateImage: GenerateImage<SeoDoc> = async ({ collectionSlug, doc, locale, req }) => {
  if (!collectionSlug || !isLinkableCollection(collectionSlug) || !doc) return ''
  if (isHome(collectionSlug, doc)) return idOf((await siteSettingsIn(req, languageOf(locale))).ogImageDefault)
  return idOf(docImage(collectionSlug, doc))
}

/** The page's public address in the language being edited, for the Google preview. */
export const generateURL: GenerateURL<SeoDoc> = ({ collectionSlug, doc, locale }) =>
  collectionSlug && isLinkableCollection(collectionSlug) && doc?.slug
    ? absoluteUrl(docPath(collectionSlug, doc.slug, languageOf(locale), doc.category))
    : getSiteUrl()
