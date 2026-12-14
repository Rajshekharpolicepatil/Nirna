import Link from 'next/link'

import { Icon } from '@/components/shared/Icon'
import { PlaceholderImage } from '@/components/shared/PlaceholderImage'
import type { ResolvedImage } from '@/utilities/media'

export type AchieverCardData = {
  href: string
  name: string
  award?: string | null
  /** e.g. "Sports · State" (labels from the CMS). */
  meta?: string
  year?: number | null
  image?: ResolvedImage
}

/** One achiever: photo, name, award, field / level and year; the whole card opens the update. */
export function AchieverCard({
  item,
  placeholder,
  compact = false,
}: {
  item: AchieverCardData
  placeholder: { label: string; illustrative: string; alt: string }
  compact?: boolean
}) {
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-sm transition-shadow hover:shadow-(--shadow-card)">
      <PlaceholderImage
        image={item.image}
        illustrativeLabel={placeholder.illustrative}
        placeholderAlt={placeholder.alt}
        label={placeholder.label}
        sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
        className={compact ? 'aspect-[4/3]' : 'aspect-[4/3] sm:aspect-square'}
      />
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <div className="flex items-center gap-2 text-xs font-semibold text-accent-foreground">
          <span className="inline-flex items-center gap-1 rounded-full bg-accent/25 px-2.5 py-0.5 text-warning-ink">
            <Icon name="award" className="size-3.5" />
            {item.year ?? ''}
          </span>
          {item.meta && <span className="truncate text-ink-muted">{item.meta}</span>}
        </div>
        <h3 className="font-heading text-lg leading-snug font-bold text-ink">
          <Link
            href={item.href}
            className="group-focus-within:underline after:absolute after:inset-0 focus-visible:outline-none"
          >
            {item.name}
          </Link>
        </h3>
        {item.award && <p className="text-sm leading-relaxed text-ink-muted">{item.award}</p>}
      </div>
    </article>
  )
}
