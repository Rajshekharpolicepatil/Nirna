import { type Crumb, PageBanner } from '@/components/shared/PageBanner'
import type { Locale } from '@/i18n/config'
import type { PageHeroBlock as PageHeroBlockProps } from '@/payload-types'
import { resolveImage } from '@/utilities/media'

import { type BlockContext, toCTA } from '../shared'

/** Breadcrumb trail after "Home": the optional parent section, then this page. */
export function pageHeroCrumbs(block: PageHeroBlockProps, locale: Locale): Crumb[] {
  const parent = toCTA(block.breadcrumbParent, locale)
  return [
    ...(parent ? [{ label: parent.label, href: parent.href }] : []),
    { label: block.breadcrumbLabel || block.title },
  ]
}

export function PageHeroBlockComponent({
  block,
  locale,
  t,
}: { block: PageHeroBlockProps } & BlockContext) {
  return (
    <PageBanner
      title={block.title}
      subtitle={block.subtitle}
      image={resolveImage(block.image, 'hero')}
      accentLine={block.accentLine}
      crumbs={block.showBreadcrumb !== false ? pageHeroCrumbs(block, locale) : undefined}
      locale={locale}
      t={t}
    />
  )
}
