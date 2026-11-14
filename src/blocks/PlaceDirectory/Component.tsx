import { Container } from '@/components/shared/Container'
import { PlaceDirectoryClient } from '@/components/places/PlaceDirectoryClient'
import { localeTags } from '@/i18n/config'
import type { PlaceDirectoryBlock as PlaceDirectoryBlockProps } from '@/payload-types'
import { resolveImage } from '@/utilities/media'
import { getDirectoryEntries, getDocNames } from '@/utilities/queries'
import { docPath } from '@/utilities/routes'

import { type BlockContext, otherLocale } from '../shared'

/** Facility services, one per line in the CMS. */
const serviceList = (doc: object): string[] =>
  'services' in doc && typeof doc.services === 'string'
    ? doc.services
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
    : []

export async function PlaceDirectoryBlockComponent({
  block,
  locale,
  t,
}: { block: PlaceDirectoryBlockProps } & BlockContext) {
  const source = block.source ?? 'places'
  const docs = (await getDirectoryEntries(source, block.categories ?? [], locale)).filter(
    // No name in this language → not listed (no silent fallback, §7.4).
    (doc) => doc.name,
  )
  const other = otherLocale(locale)
  const otherNames = await getDocNames(
    source,
    other,
    docs.map((d) => d.id),
  )
  // Nothing to list and no "coming soon" text: leave the section out entirely.
  if (docs.length === 0 && !block.emptyText) return null
  const headingId = `directory-${block.id ?? 'x'}`
  const filters = (block.categoryFilters ?? [])
    .filter((f) => f.label && f.categories?.length)
    .map((f) => ({ label: f.label!, categories: f.categories as string[] }))

  return (
    <section aria-labelledby={block.heading ? headingId : undefined} className="py-8 sm:py-10">
      <Container>
        {(block.heading || block.subheading) && (
          <div className="mb-5">
            {block.heading && (
              <h2 id={headingId} className="font-heading text-3xl font-bold text-primary sm:text-4xl">
                {block.heading}
              </h2>
            )}
            {block.subheading && (
              <p className="mt-1 text-base text-ink-muted sm:text-lg">{block.subheading}</p>
            )}
          </div>
        )}
        <PlaceDirectoryClient
          altNameLang={localeTags[other]}
          filters={filters}
          items={docs.map((doc) => ({
            key: `${source}-${doc.id}`,
            href: docPath(source, doc.slug, locale, doc.category),
            name: doc.name,
            altName: otherNames.get(doc.id) || undefined,
            summary: doc.summary ?? undefined,
            locality: ('locality' in doc && doc.locality) || undefined,
            major: 'major' in doc && Boolean(doc.major),
            category: doc.category,
            phone: ('phone' in doc && doc.phone?.trim()) || undefined,
            tags: block.showServices ? serviceList(doc).slice(0, 3) : undefined,
            image: resolveImage(doc.images?.[0]),
            placeholderAlt: t.placeholder.photoAlt(doc.name),
          }))}
          labels={{
            all: block.allLabel ?? '',
            major: block.majorLabel ?? '',
            other: block.otherLabel ?? '',
            location: block.locationLabel ?? '',
            search: block.searchPlaceholder ?? '',
            empty: block.emptyText ?? '',
            noResults: block.noResultsText ?? '',
            viewDetails: block.viewDetailsLabel ?? '',
            placeholder: t.placeholder.photo,
            illustrative: t.placeholder.illustrative,
          }}
        />
      </Container>
    </section>
  )
}
