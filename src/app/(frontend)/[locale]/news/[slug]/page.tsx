import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { otherLocale } from '@/blocks/shared'
import { EXTERNAL_ORIGINS, newsLocations, type NewsLocation } from '@/collections/news/options'
import { CmsPageView, cmsPageMetadata } from '@/components/layout/CmsPageView'
import { NewsArticleView, NewsUnavailable } from '@/components/news/NewsArticleView'
import { isLocale, locales, type Locale } from '@/i18n/config'
import { getDictionary } from '@/i18n/getDictionary'
import type { NewsPortalBlock } from '@/payload-types'
import { generateMeta, languageAlternates } from '@/seo/metadata'
import { getNewsBySlug, getRelatedNews } from '@/utilities/newsQueries'
import { getPageBySlug, getSiteSettings } from '@/utilities/queries'
import { absoluteUrl } from '@/utilities/siteUrl'

/**
 * /news/nirna|bidar|karnataka|india → the portal filtered to that area;
 * any other address → one article (or a clear "not available in this language" message).
 * Article addresses that clash with these four are refused when the article is saved.
 */
const isLocation = (slug: string): slug is NewsLocation => newsLocations.some((l) => l.value === slug)

// The four area pages are built ahead; articles are rendered on first visit and then cached.
export const generateStaticParams = () => locales.flatMap((locale) => newsLocations.map((l) => ({ locale, slug: l.value })))

async function portalOf(locale: Locale) {
  const page = await getPageBySlug('news', locale)
  return {
    title: page?.title ?? '',
    portal: page?.layout?.find((b): b is NewsPortalBlock & { blockType: 'newsPortal' } => b.blockType === 'newsPortal'),
  }
}

export async function generateMetadata({ params }: PageProps<'/[locale]/news/[slug]'>): Promise<Metadata> {
  const { locale, slug } = await params
  if (!isLocale(locale)) return {}
  if (isLocation(slug)) {
    const meta = await cmsPageMetadata('news', locale)
    const { portal } = await portalOf(locale)
    const area = portal?.[`${slug}Label` as const] ?? slug
    const title = typeof meta.title === 'object' && meta.title && 'absolute' in meta.title ? meta.title.absolute : ''
    return {
      ...meta,
      title: { absolute: `${area} · ${title}` },
      alternates: {
        canonical: absoluteUrl(`/${locale}/news/${slug}`),
        languages: languageAlternates((l) => `/${l}/news/${slug}`),
      },
    }
  }
  const doc = await getNewsBySlug(slug, locale)
  // Missing: the page renders notFound() and Next.js adds the one "noindex" tag.
  if (!doc) return {}
  if (!doc.title) return { robots: { index: false, follow: true } }
  const other = await getNewsBySlug(slug, otherLocale(locale))
  const meta = await generateMeta({
    collection: 'news',
    doc,
    locale,
    availableLocales: other?.title ? locales : [locale],
  })
  // Imported news (other publishers' articles, summarised with a link to the original): readable
  // here, but not offered to search engines — NIRNA's own reporting is what gets indexed.
  const imported = doc.newsOrigin && EXTERNAL_ORIGINS.includes(doc.newsOrigin)
  const indexed = typeof meta.robots === 'object' && meta.robots?.index
  return imported && indexed ? { ...meta, robots: { index: false, follow: true } } : meta
}

export default async function NewsSlugPage({ params, searchParams }: PageProps<'/[locale]/news/[slug]'>) {
  const { locale, slug } = await params
  if (!isLocale(locale)) notFound()

  if (isLocation(slug)) {
    const sp = await searchParams
    const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)
    return (
      <CmsPageView
        slug="news"
        locale={locale}
        view={{ newsLocation: slug, query: { q: one(sp.q), category: one(sp.category), page: one(sp.page) } }}
      />
    )
  }

  const [doc, { title: newsTitle, portal }, settings] = await Promise.all([
    getNewsBySlug(slug, locale),
    portalOf(locale),
    getSiteSettings(locale),
  ])
  if (!doc) notFound()

  if (!doc.title) {
    // Exists, but not written in this language: say so, and offer the other language.
    const other = otherLocale(locale)
    const otherDoc = await getNewsBySlug(slug, other)
    if (!otherDoc?.title) notFound()
    return <NewsUnavailable portal={portal} otherTitle={otherDoc.title} otherHref={`/${other}/news/${slug}`} locale={locale} />
  }

  const related = await getRelatedNews(doc, locale, 3)
  return (
    <NewsArticleView
      doc={doc}
      related={related}
      portal={portal}
      siteName={settings.siteName ?? ''}
      newsTitle={newsTitle}
      locale={locale}
      t={getDictionary(locale)}
    />
  )
}
