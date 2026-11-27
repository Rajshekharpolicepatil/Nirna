import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { CmsPageView, cmsPageMetadata } from '@/components/layout/CmsPageView'
import { isLocale, locales } from '@/i18n/config'

/**
 * Section page: CMS page "development" (Pages collection). A route of its own because the
 * Development section now has sub-pages (/development/projects). Stage 3.6 turns it into the
 * public development dashboard.
 */
const SLUG = 'development'

export const generateStaticParams = () => locales.map((locale) => ({ locale }))

export async function generateMetadata({ params }: PageProps<'/[locale]/development'>): Promise<Metadata> {
  const { locale } = await params
  return isLocale(locale) ? cmsPageMetadata(SLUG, locale) : {}
}

export default async function DevelopmentPage({ params }: PageProps<'/[locale]/development'>) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  return <CmsPageView slug={SLUG} locale={locale} />
}
