import { MAP_GROUP_KEYS, type MapGroup } from '@/components/map/config'
import { CategoryMapPanel } from '@/components/places/CategoryMapPanel'
import { ButtonLink } from '@/components/shared/ButtonLink'
import { Container } from '@/components/shared/Container'
import { groupLabels, worshipLabels } from '@/fields/mapGroupLabels'
import { localeTags } from '@/i18n/config'
import type { CategoryMapBlock as CategoryMapBlockProps } from '@/payload-types'
import { developmentTexts } from '@/components/development/data'
import { getVillageProfile } from '@/utilities/queries'

import { getMapPoints, mapView } from '../VillageMap/mapData'
import { type BlockContext, toCTA } from '../shared'

export async function CategoryMapBlockComponent({
  block,
  locale,
  t,
}: { block: CategoryMapBlockProps } & BlockContext) {
  const [profile, allPoints, dev] = await Promise.all([getVillageProfile(locale), getMapPoints(locale), developmentTexts(locale)])
  const groups: MapGroup[] = block.groups?.length ? block.groups : MAP_GROUP_KEYS
  const points = allPoints.filter((p) => groups.includes(p.group))
  const cta = toCTA(block.cta, locale)
  const headingId = `catmap-${block.id ?? 'x'}`

  return (
    <section aria-labelledby={block.heading ? headingId : undefined} className="py-8 sm:py-10">
      <Container>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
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
          {cta && (
            <ButtonLink href={cta.href} newTab={cta.newTab} withArrow>
              {cta.label}
            </ButtonLink>
          )}
        </div>
        <CategoryMapPanel
          points={points}
          view={mapView(profile)}
          groups={groups}
          listLimit={block.listLimit ?? 5}
          localeTag={localeTags[locale]}
          labels={{
            groups: { ...groupLabels(block), development: dev.projects?.mapGroup ?? '' },
            categories: worshipLabels(block, locale),
            emptyText: block.emptyText ?? '',
            viewDetails: block.viewDetailsLabel ?? '',
            directions: block.directionsLabel ?? '',
            mapAriaLabel: t.map.ariaLabel,
            nearMe: block.nearMeLabel ?? '',
            nearMeNote: block.nearMeNote ?? '',
            nearMeError: block.nearMeErrorText ?? '',
            youAreHere: block.youAreHereLabel ?? '',
          }}
        />
      </Container>
    </section>
  )
}
