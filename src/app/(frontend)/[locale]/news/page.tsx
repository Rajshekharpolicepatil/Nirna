import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { CmsPageView, cmsPageMetadata } from '@/components/layout/CmsPageView'
import { isLocale } from '@/i18n/config'

/** /news — the News portal (CMS page "news"); search and category come from the address. */
export async function generateMetadata({ params, searchParams }: PageProps<'/[locale]/news'>): Promise<Metadata> {
  const { locale } = await params
  if (!isLocale(locale)) return {}
  const meta = await cmsPageMetadata('news', locale)
  // Category and page share the portal's address (canonical); a text search is not indexed.
  const q = (await searchParams).q
  const indexed = typeof meta.robots === 'object' && meta.robots?.index
  return q && indexed ? { ...meta, robots: { index: false, follow: true } } : meta
}

export default async function NewsPage({ params, searchParams }: PageProps<'/[locale]/news'>) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const sp = await searchParams
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)
  return (
    <CmsPageView
      slug="news"
      locale={locale}
      view={{ query: { q: one(sp.q), category: one(sp.category), page: one(sp.page) } }}
    />
  )
}
