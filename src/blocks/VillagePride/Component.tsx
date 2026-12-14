import { AchieverCard } from '@/components/news/AchieverCard'
import { ButtonLink } from '@/components/shared/ButtonLink'
import { Container } from '@/components/shared/Container'
import { Icon } from '@/components/shared/Icon'
import type { News, VillagePrideBlock as VillagePrideBlockProps } from '@/payload-types'
import { getAchievers } from '@/utilities/newsQueries'

import { achieverCard } from '../AchieversList/Component'
import { type BlockContext, toCTA } from '../shared'

/** Homepage strip of the latest achievers; renders nothing until one is published. */
export async function VillagePrideBlockComponent({
  block,
  locale,
  t,
}: { block: VillagePrideBlockProps } & BlockContext) {
  const { docs } = await getAchievers(locale, { limit: block.limit ?? 4 })
  if (!docs.length) return null
  const cta = toCTA(block.cta, locale)
  return (
    <section aria-labelledby="village-pride" className="py-8 sm:py-10">
      <Container>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2
              id="village-pride"
              className="flex items-center gap-2 font-heading text-2xl font-bold text-primary sm:text-3xl"
            >
              <Icon name="award" className="size-7" />
              {block.heading}
            </h2>
            {block.subheading && <p className="mt-1 text-ink-muted">{block.subheading}</p>}
          </div>
          {cta && (
            <ButtonLink href={cta.href} variant="text" newTab={cta.newTab}>
              {cta.label}
            </ButtonLink>
          )}
        </div>
        <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {(docs as News[]).map((doc) => {
            const item = achieverCard(doc, locale)
            return (
              <li key={doc.id}>
                <AchieverCard
                  item={item}
                  compact
                  placeholder={{
                    label: t.placeholder.photo,
                    illustrative: t.placeholder.illustrative,
                    alt: t.placeholder.photoAlt(item.name),
                  }}
                />
              </li>
            )
          })}
        </ul>
      </Container>
    </section>
  )
}
