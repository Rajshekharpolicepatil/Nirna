import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { CmsPageView, cmsPageMetadata } from '@/components/layout/CmsPageView'
import { isLocale, locales } from '@/i18n/config'

/** Section page: CMS page "education" (Pages collection), built from blocks. */
const SLUG = 'education'

export const generateStaticParams = () => locales.map((locale) => ({ locale }))

export async function generateMetadata({ params }: PageProps<'/[locale]/education'>): Promise<Metadata> {
  const { locale } = await params
  return isLocale(locale) ? cmsPageMetadata(SLUG, locale) : {}
}

export default async function EducationPage({ params }: PageProps<'/[locale]/education'>) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  return <CmsPageView slug={SLUG} locale={locale} />
}
