import Link from 'next/link'

import { Icon } from '@/components/shared/Icon'
import { PlaceholderImage } from '@/components/shared/PlaceholderImage'
import type { ResolvedImage } from '@/utilities/media'

type Props = {
  href: string
  name: string
  /** Name in the other language, shown smaller for bilingual visitors. */
  altName?: string | null
  altNameLang?: string
  image?: ResolvedImage
  placeholderAlt: string
  placeholderLabel: string
  illustrativeLabel: string
  /** Optional short description — only when verified (§5.5). */
  description?: string | null
  /** Small category label above the name (e.g. "Temples"). */
  badge?: { label: string; color?: string } | null
  /** Locality / address line, only when verified. */
  location?: string | null
  /** Small tags, e.g. verified services. */
  tags?: string[]
  /** Verified public phone (a real link above the card's stretched link). */
  phone?: string | null
  /** Visual "View Details" button (the whole card is the link). */
  actionLabel?: string | null
}

export function PlaceCard({
  href,
  name,
  altName,
  altNameLang,
  image,
  placeholderAlt,
  placeholderLabel,
  illustrativeLabel,
  description,
  badge,
  location,
  actionLabel,
  phone,
  tags,
}: Props) {
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-sm transition-shadow hover:shadow-(--shadow-card)">
      <PlaceholderImage
        image={image}
        illustrativeLabel={illustrativeLabel}
        placeholderAlt={placeholderAlt}
        label={placeholderLabel}
        sizes="(min-width: 1024px) 15vw, (min-width: 640px) 25vw, 50vw"
        className="aspect-[4/3.6]"
      />
      <div className="flex flex-1 flex-col items-center justify-center px-3 py-3 text-center">
        {badge?.label && (
          <span
            className="mb-1.5 inline-flex items-center gap-1.5 rounded-full bg-surface-muted px-2.5 py-0.5 text-xs font-semibold text-ink"
          >
            {badge.color && (
              <span aria-hidden className="size-2 rounded-full" style={{ background: badge.color }} />
            )}
            {badge.label}
          </span>
        )}
        <h3 className="text-[0.95rem] leading-snug font-semibold text-ink">
          {/* Whole card is clickable via the stretched link. */}
          <Link
            href={href}
            className="group-focus-within:underline after:absolute after:inset-0 focus-visible:outline-none"
          >
            {name}
          </Link>
        </h3>
        {altName && altName !== name && (
          <p lang={altNameLang} className="mt-0.5 text-xs text-ink-muted">
            {altName}
          </p>
        )}
        {description && <p className="mt-1 text-sm text-ink-muted">{description}</p>}
        {location && (
          <p className="mt-1 inline-flex max-w-full items-center gap-1 text-xs text-ink-muted">
            <Icon name="pin" className="size-3.5 shrink-0 text-primary" />
            <span className="truncate">{location}</span>
          </p>
        )}
        {tags && tags.length > 0 && (
          <ul className="mt-2 flex flex-wrap justify-center gap-1">
            {tags.map((tag) => (
              <li key={tag} className="rounded-full bg-primary-soft px-2 py-0.5 text-xs text-ink">
                {tag}
              </li>
            ))}
          </ul>
        )}
        {phone && (
          <a
            href={`tel:${phone.replace(/\s+/g, '')}`}
            className="relative z-10 mt-1 inline-flex items-center gap-1 text-xs text-ink-muted hover:text-primary"
          >
            <Icon name="phone" className="size-3.5 text-primary" />
            {phone}
          </a>
        )}
        {actionLabel && (
          <span
            aria-hidden
            className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-primary px-4 py-1.5 text-sm font-semibold text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground"
          >
            {actionLabel}
            <Icon name="arrowRight" className="size-4" />
          </span>
        )}
      </div>
    </article>
  )
}
