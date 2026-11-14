import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { CmsPageView, cmsPageMetadata } from '@/components/layout/CmsPageView'
import { isLocale, locales } from '@/i18n/config'

/** Section page: CMS page "temples" (Pages collection), built from blocks. */
const SLUG = 'temples'

export const generateStaticParams = () => locales.map((locale) => ({ locale }))

export async function generateMetadata({ params }: PageProps<'/[locale]/places/temples'>): Promise<Metadata> {
  const { locale } = await params
  return isLocale(locale) ? cmsPageMetadata(SLUG, locale) : {}
}

export default async function TemplesPage({ params }: PageProps<'/[locale]/places/temples'>) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  return <CmsPageView slug={SLUG} locale={locale} />
}
