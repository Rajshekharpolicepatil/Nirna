import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { RenderBlocks } from '@/blocks/RenderBlocks'
import { CmsPageView, cmsPageMetadata } from '@/components/layout/CmsPageView'
import { PageBanner } from '@/components/shared/PageBanner'
import { isLocale, locales } from '@/i18n/config'
import { getDictionary } from '@/i18n/getDictionary'
import { getPageBySlug } from '@/utilities/queries'
import { HOME_SLUG } from '@/utilities/routes'

/**
 * Services: the entry point to the resident services (complaints, Panchayat feedback, project
 * suggestions, notices, My submissions). The CMS page "services" when it is published, so editors
 * keep control of its wording; until then the homepage's own "Resident services" section, so the
 * menu link always leads somewhere useful.
 */
const SLUG = 'services'

export const generateStaticParams = () => locales.map((locale) => ({ locale }))

const homeServicesBlock = async (locale: Parameters<typeof getPageBySlug>[1]) =>
  (await getPageBySlug(HOME_SLUG, locale))?.layout?.find((b) => b.blockType === 'residentServices') ?? null

export async function generateMetadata({ params }: PageProps<'/[locale]/services'>): Promise<Metadata> {
  const { locale } = await params
  if (!isLocale(locale)) return {}
  if (await getPageBySlug(SLUG, locale)) return cmsPageMetadata(SLUG, locale)
  const block = await homeServicesBlock(locale)
  return block && 'heading' in block ? { title: block.heading ?? undefined, description: block.text ?? undefined } : {}
}

export default async function ServicesPage({ params }: PageProps<'/[locale]/services'>) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  if (await getPageBySlug(SLUG, locale)) return <CmsPageView slug={SLUG} locale={locale} />

  const block = await homeServicesBlock(locale)
  if (!block || block.blockType !== 'residentServices') notFound()
  const t = getDictionary(locale)
  return (
    <>
      <PageBanner title={block.heading ?? ''} locale={locale} t={t} crumbs={[{ label: block.heading ?? '' }]} />
      <RenderBlocks blocks={[block]} locale={locale} t={t} />
    </>
  )
}
