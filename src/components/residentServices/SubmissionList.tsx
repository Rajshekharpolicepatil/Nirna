import Link from 'next/link'

import { formatDate } from '@/components/account/ResidentShell'
import { Icon } from '@/components/shared/Icon'
import type { Locale } from '@/i18n/config'
import { submissionPath, type SubmissionKind, type SubmissionStatus } from '@/lib/residentServices/workflow'

import { type HistoryTexts, kindLabel, type ServicesTexts, statusLabel } from './data'

type Item = {
  id: number | string
  reference?: string | null
  kind: string
  title?: string | null
  status: string
  createdAt: string
  lastResponseAt?: string | null
}

const day = (iso: string, locale: Locale) => formatDate(iso, locale, { day: 'numeric', month: 'short', year: 'numeric' })

/** Final statuses look quieter than open ones; colour is never the only signal (the word is shown). */
const tone = (status: string) =>
  ['closed', 'rejected', 'withdrawn'].includes(status)
    ? 'bg-surface-muted text-ink-muted'
    : status === 'needs_information'
      ? 'bg-warning-bg text-warning-ink'
      : status === 'resolved'
        ? 'bg-primary-soft text-primary'
        : 'bg-accent/20 text-ink'

/**
 * A resident's submissions, newest first: reference, kind, title, date sent, status and the date
 * of the latest reply. Plain text only (what residents typed is never rendered as HTML).
 */
export function SubmissionList({
  items,
  s,
  locale,
  showKind = false,
  h,
}: {
  items: Item[]
  s: ServicesTexts
  locale: Locale
  showKind?: boolean
  /** My Submissions wording: needed when the list can hold place suggestions. */
  h?: HistoryTexts['history']
}) {
  const c = s.common ?? {}
  if (!items.length) return <p className="text-sm text-ink-muted">{c.empty}</p>
  return (
    <ul className="flex flex-col gap-3">
      {items.map((item) => {
        if (item.kind === 'place') return <PlaceCard key={item.id} item={item} h={h ?? {}} locale={locale} />
        const kind = item.kind as SubmissionKind
        const status = item.status as SubmissionStatus
        return (
          <li key={item.id}>
            <Link
              href={submissionPath(locale, item.reference ?? '')}
              className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4 transition-colors hover:border-primary/50 hover:bg-primary-soft/30"
            >
              <span className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-ink-muted">
                  <span className="sr-only">{c.reference}: </span>
                  {item.reference}
                  {showKind && <span className="ms-2 font-sans">· {kindLabel(s, kind)}</span>}
                </span>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${tone(status)}`}>
                  <span className="sr-only">{c.status}: </span>
                  {statusLabel(s, kind, status)}
                </span>
              </span>
              <span className="font-semibold break-words text-ink">{item.title}</span>
              <span className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted">
                <span>
                  {c.submittedOn}: {day(item.createdAt, locale)}
                </span>
                <span>
                  {c.latestResponse}: {item.lastResponseAt ? day(item.lastResponseAt, locale) : c.noResponse}
                </span>
                <span className="ms-auto inline-flex items-center gap-1 font-semibold text-primary">
                  {c.view}
                  <Icon name="arrowRight" className="size-3.5" />
                </span>
              </span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

const PLACE_STATUS = { new: 'placeNew', 'in-review': 'placeInReview', accepted: 'placeAccepted', rejected: 'placeRejected' } as const

/**
 * A place suggestion (Phase 2, Stage 2.6): the place name, the date and where it stands. Not a
 * link — the office handles these in the admin, and residents have nothing more to see or do.
 */
function PlaceCard({ item, h, locale }: { item: Item; h: NonNullable<HistoryTexts['history']>; locale: Locale }) {
  const key = PLACE_STATUS[item.status as keyof typeof PLACE_STATUS]
  const status = (key && h[key]) || item.status
  return (
    <li className="flex flex-col gap-2 rounded-2xl border border-dashed border-border bg-surface p-4">
      <span className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-ink-muted">{h.placeKind}</span>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${item.status === 'rejected' ? 'bg-surface-muted text-ink-muted' : item.status === 'accepted' ? 'bg-primary-soft text-primary' : 'bg-accent/20 text-ink'}`}>
          {status}
        </span>
      </span>
      <span className="font-semibold break-words text-ink">{item.title}</span>
      <span className="text-xs text-ink-muted">{day(item.createdAt, locale)}</span>
      {h.placeNote && <span className="text-xs text-ink-muted">{h.placeNote}</span>}
    </li>
  )
}
