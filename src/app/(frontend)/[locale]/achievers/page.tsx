import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { CmsPageView, cmsPageMetadata } from '@/components/layout/CmsPageView'
import { isLocale } from '@/i18n/config'

/** /achievers — "Our Achievers" (CMS page "achievers"); field, year and page come from the address. */
export async function generateMetadata({
  params,
  searchParams,
}: PageProps<'/[locale]/achievers'>): Promise<Metadata> {
  const { locale } = await params
  if (!isLocale(locale)) return {}
  const meta = await cmsPageMetadata('achievers', locale)
  // Filtered views share the page's address (canonical) and are not indexed separately.
  const sp = await searchParams
  const indexed = typeof meta.robots === 'object' && meta.robots?.index
  return (sp.field || sp.year || sp.page) && indexed
    ? { ...meta, robots: { index: false, follow: true } }
    : meta
}

export default async function AchieversPage({
  params,
  searchParams,
}: PageProps<'/[locale]/achievers'>) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const sp = await searchParams
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)
  return (
    <CmsPageView
      slug="achievers"
      locale={locale}
      view={{ query: { field: one(sp.field), year: one(sp.year), page: one(sp.page) } }}
    />
  )
}
