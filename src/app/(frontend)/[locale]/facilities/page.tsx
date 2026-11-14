import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { CmsPageView, cmsPageMetadata } from '@/components/layout/CmsPageView'
import { isLocale, locales } from '@/i18n/config'

/** Section page: CMS page "facilities" (Pages collection), built from blocks. */
const SLUG = 'facilities'

export const generateStaticParams = () => locales.map((locale) => ({ locale }))

export async function generateMetadata({ params }: PageProps<'/[locale]/facilities'>): Promise<Metadata> {
  const { locale } = await params
  return isLocale(locale) ? cmsPageMetadata(SLUG, locale) : {}
}

export default async function FacilitiesPage({ params }: PageProps<'/[locale]/facilities'>) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  return <CmsPageView slug={SLUG} locale={locale} />
}
