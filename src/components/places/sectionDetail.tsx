import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { pageHeroCrumbs } from '@/blocks/PageHero/Component'
import { otherLocale } from '@/blocks/shared'
import { JsonLd } from '@/components/JsonLd'
import { shareTexts } from '@/components/shared/shareLabels'
import { localeTags, locales, type Locale } from '@/i18n/config'
import { getDictionary } from '@/i18n/getDictionary'
import type { Facility, Place } from '@/payload-types'
import { breadcrumbLd, placeLd } from '@/seo/jsonLd'
import { richTextToPlain } from '@/seo/documents'
import { generateMeta } from '@/seo/metadata'
import { resolveImage } from '@/utilities/media'
import {
  getDocBySlug,
  getDocNames,
  getMapLocationCoords,
  getNamedLocales,
  getPageBySlug,
  getRelatedEntries,
  getSiteSettings,
  getSlugs,
} from '@/utilities/queries'
import { docPath } from '@/utilities/routes'
import { absoluteUrl } from '@/utilities/siteUrl'

import { type DetailEntry, type DetailLabels, LocationDetail } from './LocationDetail'

/**
 * One Places section's detail pages, e.g. temples → /places/temples/<slug>.
 * `sectionPage` is the section's CMS page: its hero gives the breadcrumb, its Place Directory
 * block the detail headings.
 */
export type Section = {
  collection: 'places' | 'facilities'
  categories: string[]
  sectionPage: string
}

const RELATED_LIMIT = 3

const hasText = (value: unknown) => richTextToPlain(value).length > 0
const clean = (value?: string | null) => value?.trim() || undefined

type Doc = Place | Facility

const isPlace = (doc: Doc, collection: Section['collection']): doc is Place =>
  collection === 'places'

function toEntry(
  doc: Doc,
  collection: Section['collection'],
  labels: DetailLabels,
  altName?: string,
  mapCoords?: [number, number],
): DetailEntry {
  const sections: DetailEntry['sections'] = []
  const lists: DetailEntry['lists'] = []
  if (hasText(doc.description)) {
    sections.push({ key: 'about', heading: labels.aboutHeading, body: doc.description })
  }
  if (isPlace(doc, collection)) {
    // Temples etc.: only sections the administrator ticked as verified.
    const verified = [
      ['history', doc.history, doc.historyVerified, labels.historyHeading],
      ['significance', doc.significance, doc.significanceVerified, labels.significanceHeading],
      ['festivals', doc.festivals, doc.festivalsVerified, labels.festivalsHeading],
    ] as const
    for (const [key, body, ok, heading] of verified) {
      if (ok && hasText(body)) sections.push({ key, heading, body })
    }
  }
  if (!isPlace(doc, collection)) {
    const items = (doc.programmes ?? []).map((p) => clean(p.label)).filter((x) => x !== undefined)
    if (items.length) lists.push({ key: 'programmes', heading: labels.programmesHeading, items })
    const services = (doc.services ?? '')
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
    if (services.length) lists.push({ key: 'services', heading: labels.servicesHeading, items: services })
  }
  const place = isPlace(doc, collection)
  const phone = place ? doc.contact?.phone : doc.phone
  const email = place ? doc.contact?.email : doc.email

  return {
    name: doc.name,
    altName,
    summary: clean(doc.summary),
    images: (doc.images ?? []).map((img) => resolveImage(img)).filter((i) => i !== undefined),
    sections,
    lists,
    locality: clean(doc.locality),
    address: clean(doc.address),
    phone: clean(phone),
    email: clean(email),
    openingHours: place ? undefined : clean(doc.openingHours),
    coords:
      doc.coordinatesVerified && doc.latitude != null && doc.longitude != null
        ? [doc.latitude, doc.longitude]
        : mapCoords,
    verified: doc.verificationStatus === 'verified',
    lastReviewed: doc.lastReviewed ?? undefined,
  }
}

/** The document, if it belongs to this section and has a name in this language. */
async function findDoc(section: Section, slug: string, locale: Locale) {
  const doc = (await getDocBySlug(section.collection, slug, locale)) as Doc | null
  return doc && section.categories.includes(doc.category) && doc.name ? doc : null
}

export const sectionDetailParams = async (section: Section) => {
  const slugs = await getSlugs(section.collection, section.categories)
  return locales.flatMap((locale) => slugs.map((slug) => ({ locale, slug })))
}

export const sectionDetailMeta = async (
  section: Section,
  slug: string,
  locale: Locale,
): Promise<Metadata> => {
  const doc = await findDoc(section, slug, locale)
  const available = doc ? (await getNamedLocales(section.collection, [doc.id])).get(doc.id) : undefined
  return generateMeta({ collection: section.collection, doc, locale, availableLocales: available })
}

export async function SectionDetailPage({
  section,
  slug,
  locale,
}: {
  section: Section
  slug: string
  locale: Locale
}) {
  const doc = await findDoc(section, slug, locale)
  if (!doc) notFound()

  const other = otherLocale(locale)
  const ownCoords = doc.coordinatesVerified && doc.latitude != null && doc.longitude != null
  const [page, settings, siblings, mapCoords, share] = await Promise.all([
    getPageBySlug(section.sectionPage, locale),
    getSiteSettings(locale),
    getRelatedEntries(section.collection, section.categories, doc.id, locale, RELATED_LIMIT),
    // Coordinates entered on a Map Location instead of the Place/Facility itself.
    ownCoords ? undefined : getMapLocationCoords(section.collection, doc.id),
    shareTexts(locale),
  ])
  const related = (siblings as Doc[]).filter((d) => d.name)
  const altNames = await getDocNames(section.collection, other, [
    doc.id,
    ...related.map((d) => d.id),
  ])

  const hero = page?.layout?.find((b) => b.blockType === 'pageHero')
  const directory = page?.layout?.find((b) => b.blockType === 'placeDirectory')
  const labels = directory?.detail ?? {}
  const sectionHref = docPath('pages', section.sectionPage, locale)
  const crumbs = hero
    ? pageHeroCrumbs(hero, locale).map((c, i, all) =>
        i === all.length - 1 ? { ...c, href: sectionHref } : c,
      )
    : []
  const t = getDictionary(locale)

  return (
    <>
      <JsonLd
        nodes={[
          breadcrumbLd([
            { name: settings.siteName ?? '', path: `/${locale}` },
            ...crumbs.flatMap((c) => (c.href ? [{ name: c.label, path: c.href }] : [])),
            { name: doc.name, path: docPath(section.collection, doc.slug, locale, doc.category) },
          ]),
          placeLd(section.collection, doc, locale),
        ]}
      />
      <LocationDetail
        entry={toEntry(doc, section.collection, labels, altNames.get(doc.id), mapCoords)}
        altNameLang={localeTags[other]}
        related={related.map((d) => ({
          key: String(d.id),
          href: docPath(section.collection, d.slug, locale, d.category),
          name: d.name,
          altName: altNames.get(d.id),
          image: resolveImage(d.images?.[0]),
          summary: clean(d.summary),
          locality: clean(d.locality),
        }))}
        crumbs={crumbs}
        backHref={sectionHref}
        mapHref={`${docPath('pages', 'map', locale)}?location=${
          section.collection === 'places' ? 'place' : 'facility'
        }-${doc.id}`}
        labels={labels}
        viewDetailsLabel={directory?.viewDetailsLabel}
        share={{ ...share, url: absoluteUrl(docPath(section.collection, doc.slug, locale, doc.category)) }}
        locale={locale}
        t={t}
      />
    </>
  )
}
