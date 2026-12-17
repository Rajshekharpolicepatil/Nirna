import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'

import { CmsPageView, cmsPageMetadata } from '@/components/layout/CmsPageView'
import { isLocale, locales } from '@/i18n/config'
import { getPublishedPageSlugs } from '@/utilities/queries'
import { docPath, HOME_SLUG, PAGE_PATHS } from '@/utilities/routes'

/** Any other CMS page, e.g. /kn/about, built from blocks. */
// Rebuilt when content is saved, and at least every 15 minutes so Village Updates and Events
// leave the page at their "Expires on" time (lib/content/notExpired.ts).
export const revalidate = 900

export async function generateStaticParams() {
  // The homepage and section pages (e.g. /places/temples) have their own routes.
  const slugs = (await getPublishedPageSlugs()).filter(
    (slug) => slug !== HOME_SLUG && !PAGE_PATHS[slug],
  )
  return locales.flatMap((locale) => slugs.map((slug) => ({ locale, slug })))
}

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/[slug]'>): Promise<Metadata> {
  const { locale, slug } = await params
  if (!isLocale(locale)) return {}
  return cmsPageMetadata(slug, locale)
}

export default async function CmsPage({ params }: PageProps<'/[locale]/[slug]'>) {
  const { locale, slug } = await params
  if (!isLocale(locale)) notFound()
  // One address per page: /kn/home → /kn, /kn/temples → /kn/places/temples.
  if (slug === HOME_SLUG || (PAGE_PATHS[slug] && PAGE_PATHS[slug] !== `/${slug}`)) {
    permanentRedirect(docPath('pages', slug, locale))
  }
  return <CmsPageView slug={slug} locale={locale} />
}
