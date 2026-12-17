import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { RenderBlocks } from '@/blocks/RenderBlocks'
import { AnnouncementStrip } from '@/components/announcements/LiveAnnouncements'
import { isLocale } from '@/i18n/config'
import { getDictionary } from '@/i18n/getDictionary'
import { generateMeta } from '@/seo/metadata'
import { getPageBySlug } from '@/utilities/queries'
import { HOME_SLUG } from '@/utilities/routes'

/** Homepage: the published Pages document with slug "home", built from blocks in the CMS. */
// Rebuilt when content is saved, and at least every 15 minutes so Village Updates and Events
// leave the page at their "Expires on" time (lib/content/notExpired.ts).
export const revalidate = 900

export async function generateMetadata({ params }: PageProps<'/[locale]'>): Promise<Metadata> {
  const { locale } = await params
  if (!isLocale(locale)) return {}
  // Titled with the site name unless the page has an SEO title.
  return generateMeta({ collection: 'pages', doc: await getPageBySlug(HOME_SLUG, locale), locale })
}

export default async function HomePage({ params }: PageProps<'/[locale]'>) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()

  const page = await getPageBySlug(HOME_SLUG, locale)
  if (!page) notFound()

  return (
    <>
      {/* Stage 3.5: the latest live announcements (hidden when there are none). */}
      <AnnouncementStrip locale={locale} />
      <RenderBlocks blocks={page.layout} locale={locale} t={getDictionary(locale)} />
    </>
  )
}
