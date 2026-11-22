import Link from 'next/link'

import { fill } from '@/email/layout'

import type { HistoryTexts } from './data'

const pill =
  'inline-flex min-h-10 items-center rounded-full border border-border px-4 text-sm font-semibold text-primary hover:border-primary/50 hover:bg-primary-soft/30'

/**
 * Previous / Next links with "Page 2 of 5" between them (plain links: they work without
 * JavaScript and can be bookmarked). Shown only when there is more than one page.
 */
export function Pager({
  page,
  totalPages,
  href,
  w,
}: {
  page: number
  totalPages: number
  href: (page: number) => string
  w: NonNullable<HistoryTexts['history']>
}) {
  if (totalPages <= 1) return null
  return (
    <nav aria-label={w.pagesLabel ?? undefined} className="mt-5 flex flex-wrap items-center justify-between gap-3">
      {page > 1 ? (
        <Link href={href(page - 1)} rel="prev" className={pill}>
          ← {w.previous}
        </Link>
      ) : (
        <span />
      )}
      <p className="text-sm text-ink-muted">{fill(w.pageOf ?? '', { page: String(page), pages: String(totalPages) })}</p>
      {page < totalPages ? (
        <Link href={href(page + 1)} rel="next" className={pill}>
          {w.next} →
        </Link>
      ) : (
        <span />
      )}
    </nav>
  )
}

/** A page number from the address: a whole number from 1 up, otherwise 1. */
export function pageFrom(value: string | string[] | undefined) {
  const n = Number(typeof value === 'string' ? value : '1')
  return Number.isInteger(n) && n >= 1 && n <= 10_000 ? n : 1
}
