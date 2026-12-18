import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { pageHeroCrumbs } from '@/blocks/PageHero/Component'
import { EventDetail } from '@/components/events/EventDetail'
import { JsonLd } from '@/components/JsonLd'
import { isLocale, locales } from '@/i18n/config'
import { getDictionary } from '@/i18n/getDictionary'
import { formatEventWhen, hasEnded } from '@/lib/events/dates'
import { richTextToPlain } from '@/seo/documents'
import { breadcrumbLd, eventLd } from '@/seo/jsonLd'
import { generateMeta } from '@/seo/metadata'
import { pictureFileName, resolveImage } from '@/utilities/media'
import {
  getEventBySlug,
  getEventSlugs,
  getNamedLocales,
  getPageBySlug,
  getSiteSettings,
} from '@/utilities/queries'
import { docPath } from '@/utilities/routes'
import { absoluteUrl } from '@/utilities/siteUrl'

/** Page that holds the Upcoming events box: its hero gives the breadcrumb, the box the words. */
const LIST_PAGE = 'news'

// Built ahead for published events; refreshed when any content is saved, and at least every 15
// minutes so "This event has ended" appears, and an expired event leaves, on time.
export const revalidate = 900

export const generateStaticParams = async () => {
  const slugs = await getEventSlugs()
  return locales.flatMap((locale) => slugs.map((slug) => ({ locale, slug })))
}

/** The event, if it has a name in this language (no silent fallback to the other language). */
async function findEvent(slug: string, locale: Parameters<typeof getEventBySlug>[1]) {
  const doc = await getEventBySlug(slug, locale)
  return doc?.name ? doc : null
}

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/events/[slug]'>): Promise<Metadata> {
  const { locale, slug } = await params
  if (!isLocale(locale)) return {}
  const doc = await findEvent(slug, locale)
  const available = doc ? (await getNamedLocales('events', [doc.id])).get(doc.id) : undefined
  return generateMeta({ collection: 'events', doc, locale, availableLocales: available })
}

/** One village event: dates, place, programme (description) and photos. */
export default async function EventPage({ params }: PageProps<'/[locale]/events/[slug]'>) {
  const { locale, slug } = await params
  if (!isLocale(locale)) notFound()
  const doc = await findEvent(slug, locale)
  if (!doc) notFound()

  const [page, settings] = await Promise.all([
    getPageBySlug(LIST_PAGE, locale),
    getSiteSettings(locale),
  ])
  const hero = page?.layout?.find((b) => b.blockType === 'pageHero')
  const box = page?.layout?.find((b) => b.blockType === 'upcomingEvents')
  // Share / download words: the same as on Village Updates (the page's Village Updates box).
  const portal = page?.layout?.find((b) => b.blockType === 'newsPortal')
  const a = (portal && 'article' in portal ? portal.article : null) ?? {}
  const backHref = docPath('pages', LIST_PAGE, locale)
  const crumbs = hero
    ? pageHeroCrumbs(hero, locale).map((c, i, all) =>
        i === all.length - 1 ? { ...c, href: backHref } : c,
      )
    : []
  const place =
    doc.place && typeof doc.place === 'object' && doc.place.name && doc.place.slug
      ? doc.place
      : undefined

  return (
    <>
      <JsonLd
        nodes={[
          breadcrumbLd([
            { name: settings.siteName ?? '', path: `/${locale}` },
            ...crumbs.flatMap((c) => (c.href ? [{ name: c.label, path: c.href }] : [])),
            { name: doc.name, path: docPath('events', doc.slug, locale) },
          ]),
          eventLd(doc, locale),
        ]}
      />
      <EventDetail
        entry={{
          name: doc.name,
          when: formatEventWhen(doc.startDate, doc.endDate, locale),
          startDate: doc.startDate,
          location: doc.location?.trim() || undefined,
          place: place && {
            name: place.name,
            href: docPath('places', place.slug, locale, place.category),
          },
          description: richTextToPlain(doc.description) ? doc.description : undefined,
          images: (doc.images ?? []).map((img) => resolveImage(img)).filter((i) => i !== undefined),
          ended: hasEnded(doc.startDate, doc.endDate),
        }}
        crumbs={crumbs}
        backHref={backHref}
        labels={box?.detail ?? {}}
        share={{
          url: absoluteUrl(docPath('events', doc.slug, locale)),
          siteName: settings.siteName ?? '',
          labels: {
            share: a.shareLabel ?? '',
            copy: a.copyLinkLabel ?? '',
            copied: a.copiedLabel ?? '',
            whatsapp: a.whatsappLabel ?? '',
          },
        }}
        poster={{
          view: a.viewPictureLabel ?? '',
          download: a.downloadLabel ?? '',
          close: a.closeLabel ?? '',
        }}
        fileName={pictureFileName(doc.slug, doc.images?.[0])}
        locale={locale}
        t={getDictionary(locale)}
      />
    </>
  )
}
