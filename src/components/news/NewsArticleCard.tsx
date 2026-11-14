import Link from 'next/link'

import { Icon } from '@/components/shared/Icon'
import { PlaceholderImage } from '@/components/shared/PlaceholderImage'
import type { ResolvedImage } from '@/utilities/media'

export type NewsCardData = {
  href: string
  title: string
  summary?: string | null
  category?: string
  location?: string
  date?: string
  dateTime?: string
  image?: ResolvedImage
  external: boolean
  /** Publisher (external) — shown so readers know whose reporting it is. */
  sourceName?: string | null
}

/**
 * One article card. External items have no picture (publishers' images are not reused): they
 * show a source panel instead, and a clear "External source" badge.
 */
export function NewsArticleCard({
  item,
  badges,
  placeholder,
  featured = false,
}: {
  item: NewsCardData
  badges: { nirna: string; external: string }
  placeholder: { label: string; illustrative: string; alt: string }
  featured?: boolean
}) {
  return (
    <article
      className={`group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-sm transition-shadow hover:shadow-(--shadow-card) ${
        featured ? 'md:flex-row' : ''
      }`}
    >
      {item.external ? (
        <div
          className={`flex flex-col items-center justify-center gap-2 bg-[#e8eefc] px-4 py-6 text-center text-[#1e3a8a] ${
            featured ? 'md:w-2/5' : 'aspect-[16/7]'
          }`}
        >
          <Icon name="megaphone" className="size-7" />
          <span className="text-sm font-semibold">{item.sourceName}</span>
        </div>
      ) : (
        <PlaceholderImage
          image={item.image}
          illustrativeLabel={placeholder.illustrative}
          placeholderAlt={placeholder.alt}
          label={placeholder.label}
          sizes={featured ? '(min-width: 768px) 40vw, 100vw' : '(min-width: 1024px) 30vw, (min-width: 640px) 50vw, 100vw'}
          className={featured ? 'aspect-[16/9] md:aspect-auto md:w-2/5' : 'aspect-[16/9]'}
        />
      )}
      <div className="flex flex-1 flex-col gap-2 p-5">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
          <span
            className={`rounded-full px-2.5 py-0.5 ${
              item.external ? 'bg-[#e8eefc] text-[#1e3a8a]' : 'bg-primary-soft text-primary'
            }`}
          >
            {item.external ? badges.external : badges.nirna}
          </span>
          {item.category && <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-ink">{item.category}</span>}
          {item.location && (
            <span className="inline-flex items-center gap-1 text-ink-muted">
              <Icon name="pin" className="size-3.5" />
              {item.location}
            </span>
          )}
        </div>
        <h3 className={`font-heading leading-snug font-bold text-ink ${featured ? 'text-2xl' : 'text-lg'}`}>
          <Link href={item.href} className="after:absolute after:inset-0 focus-visible:outline-none group-focus-within:underline">
            {item.title}
          </Link>
        </h3>
        {item.summary && <p className="line-clamp-3 text-sm leading-relaxed text-ink-muted">{item.summary}</p>}
        {item.date && (
          <p className="mt-auto pt-1 text-xs text-ink-muted">
            <time dateTime={item.dateTime}>{item.date}</time>
            {item.external && item.sourceName ? ` · ${item.sourceName}` : ''}
          </p>
        )}
      </div>
    </article>
  )
}
