import Link from 'next/link'

import { CategoryIcon } from '@/components/places/CategoryIcon'
import { Container } from '@/components/shared/Container'
import { Icon } from '@/components/shared/Icon'
import { PlaceholderImage } from '@/components/shared/PlaceholderImage'
import type { CategoryCardsBlock as CategoryCardsBlockProps } from '@/payload-types'
import { resolveImage } from '@/utilities/media'

import { type BlockContext, toCTA } from '../shared'

export function CategoryCardsBlockComponent({
  block,
  locale,
  t,
}: { block: CategoryCardsBlockProps } & BlockContext) {
  const cards = block.cards ?? []
  if (cards.length === 0) return null
  const headingId = `cards-${block.id ?? 'x'}`

  return (
    <section aria-labelledby={block.heading ? headingId : undefined} className="py-6 sm:py-8">
      <Container>
        {block.heading && (
          <h2 id={headingId} className="font-heading text-3xl font-bold text-primary sm:text-4xl">
            {block.heading}
          </h2>
        )}
        {block.subheading && (
          <p className="mt-1 text-base text-ink-muted sm:text-lg">{block.subheading}</p>
        )}
        <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {cards.map((card) => {
            const cta = toCTA(card.cta, locale)
            const image = resolveImage(card.image)
            return (
              <li key={card.id ?? card.title}>
                <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-(--shadow-card) transition-shadow hover:shadow-lg">
                  {image ? (
                    <PlaceholderImage
                      image={image}
                      illustrativeLabel={t.placeholder.illustrative}
                      placeholderAlt={card.title}
                      label={t.placeholder.photo}
                      sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
                      className="aspect-[16/9]"
                    />
                  ) : (
                    <div className="flex h-24 items-center justify-center bg-primary-soft sm:h-32">
                      <span className="flex size-16 items-center justify-center rounded-full bg-surface text-primary shadow-sm">
                        <CategoryIcon name={card.icon} className="size-9" />
                      </span>
                    </div>
                  )}
                  <div className="flex flex-1 flex-col p-5">
                    <h3 className="font-heading text-xl font-bold text-primary">
                      {cta ? (
                        <Link
                          href={cta.href}
                          className="after:absolute after:inset-0 focus-visible:outline-none group-focus-within:underline"
                        >
                          {card.title}
                        </Link>
                      ) : (
                        card.title
                      )}
                    </h3>
                    {card.description && (
                      <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-muted">
                        {card.description}
                      </p>
                    )}
                    {cta && (
                      <span
                        aria-hidden
                        className="mt-4 inline-flex items-center gap-2 self-start rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground transition-colors group-hover:bg-primary-hover"
                      >
                        {cta.label}
                        <Icon name="arrowRight" className="size-4" />
                      </span>
                    )}
                  </div>
                </article>
              </li>
            )
          })}
        </ul>
      </Container>
    </section>
  )
}
