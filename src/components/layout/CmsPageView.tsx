import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { pageHeroCrumbs } from '@/blocks/PageHero/Component'
import { RenderBlocks } from '@/blocks/RenderBlocks'
import type { BlockContext } from '@/blocks/shared'
import { JsonLd } from '@/components/JsonLd'
import type { Locale } from '@/i18n/config'
import { getDictionary } from '@/i18n/getDictionary'
import { breadcrumbLd } from '@/seo/jsonLd'
import { generateMeta } from '@/seo/metadata'
import { getPageBySlug, getSiteSettings } from '@/utilities/queries'
import { docPath } from '@/utilities/routes'

export const cmsPageMetadata = async (slug: string, locale: Locale): Promise<Metadata> =>
  generateMeta({ collection: 'pages', doc: await getPageBySlug(slug, locale), locale })

/** A Pages document rendered from its blocks, with breadcrumb structured data. */
export async function CmsPageView({
  slug,
  locale,
  view,
}: {
  slug: string
  locale: Locale
  /** Route state for blocks that need it (e.g. News location + search). */
  view?: BlockContext['view']
}) {
  const [page, settings] = await Promise.all([getPageBySlug(slug, locale), getSiteSettings(locale)])
  if (!page) notFound()

  const hero = page.layout?.find((b) => b.blockType === 'pageHero')
  const parents = hero ? pageHeroCrumbs(hero, locale).slice(0, -1) : []

  return (
    <>
      <JsonLd
        nodes={[
          breadcrumbLd([
            { name: settings.siteName ?? '', path: `/${locale}` },
            ...parents.flatMap((c) => (c.href ? [{ name: c.label, path: c.href }] : [])),
            { name: page.title, path: docPath('pages', slug, locale) },
          ]),
        ]}
      />
      <RenderBlocks blocks={page.layout} locale={locale} t={getDictionary(locale)} view={view} />
    </>
  )
}
