import { PlaceCard } from '@/components/cards/PlaceCard'
import { colorFor, groupForCategory } from '@/components/map/config'
import { ButtonLink } from '@/components/shared/ButtonLink'
import { Container } from '@/components/shared/Container'
import { groupLabels, worshipLabels } from '@/fields/mapGroupLabels'
import type { FeaturedPlacesBlock as FeaturedPlacesBlockProps } from '@/payload-types'
import { resolveImage } from '@/utilities/media'
import { getFeaturedLocations } from '@/utilities/queries'
import { docPath } from '@/utilities/routes'

import { type BlockContext, toCTA } from '../shared'

export async function FeaturedPlacesBlockComponent({
  block,
  locale,
  t,
}: { block: FeaturedPlacesBlockProps } & BlockContext) {
  const limit = block.limit ?? 4
  const { places, facilities } = await getFeaturedLocations(locale, limit)
  const labels = groupLabels(block)
  const worship = worshipLabels(block, locale)

  // Places and facilities take turns, so both kinds appear (temples cannot fill every slot).
  // Entries without a name in this language are skipped, not shown in the other one (§7.4).
  const named = {
    places: places.filter((p) => p.name).map((p) => ({ ...p, collection: 'places' as const })),
    facilities: facilities
      .filter((f) => f.name)
      .map((f) => ({ ...f, collection: 'facilities' as const })),
  }
  const items: ((typeof named.places)[number] | (typeof named.facilities)[number])[] = []
  for (let i = 0; items.length < limit && (i < named.places.length || i < named.facilities.length); i++) {
    if (named.places[i]) items.push(named.places[i]!)
    if (named.facilities[i] && items.length < limit) items.push(named.facilities[i]!)
  }

  const viewAll = toCTA(block.viewAll, locale)
  const headingId = `featured-${block.id ?? 'x'}`

  return (
    <section aria-labelledby={block.heading ? headingId : undefined} className="py-8 sm:py-10">
      <Container>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            {block.heading && (
              <h2 id={headingId} className="font-heading text-3xl font-bold text-primary sm:text-4xl">
                {block.heading}
              </h2>
            )}
            {block.subheading && (
              <p className="mt-1 text-base text-ink-muted sm:text-lg">{block.subheading}</p>
            )}
          </div>
          {viewAll && items.length > 0 && (
            <ButtonLink href={viewAll.href} newTab={viewAll.newTab} variant="text" withArrow>
              {viewAll.label}
            </ButtonLink>
          )}
        </div>

        {items.length === 0 ? (
          block.emptyText && (
            <p className="mt-6 rounded-2xl border border-dashed border-border bg-surface px-5 py-8 text-center text-sm text-ink-muted">
              {block.emptyText}
            </p>
          )
        ) : (
          <ul className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {items.map((doc) => {
              const group = groupForCategory(doc.category)
              return (
                <li key={`${doc.collection}-${doc.id}`}>
                  <PlaceCard
                    href={docPath(doc.collection, doc.slug, locale, doc.category)}
                    name={doc.name}
                    image={resolveImage(doc.images?.[0])}
                    placeholderAlt={t.placeholder.photoAlt(doc.name)}
                    placeholderLabel={t.placeholder.photo}
                    illustrativeLabel={t.placeholder.illustrative}
                    badge={(() => {
                      // A church or masjid card names its own kind (not only the group), in its own colour.
                      const own = doc.category === 'church' || doc.category === 'masjid' ? worship[doc.category] : ''
                      const label = own || labels[group]
                      return label ? { label, color: colorFor(group, doc.category) } : null
                    })()}
                    location={doc.address?.split('\n')[0]}
                  />
                </li>
              )
            })}
          </ul>
        )}
      </Container>
    </section>
  )
}
