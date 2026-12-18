'use client'

import Link from 'next/link'
import { useSyncExternalStore } from 'react'

import { type Day, dayAsDate, INDIA_TZ, todayIst } from '@/lib/calendar/days'
import type { CalendarItem } from '@/lib/calendar/items'
import { Container } from '@/components/shared/Container'
import { Icon } from '@/components/shared/Icon'

import { GROUP_STYLE } from './format'

const noSubscribe = () => () => {}

/**
 * Home page "Coming up": the next few items (today first), one per repeating date, side by side
 * and scrolling sideways on a phone. Each opens the full calendar. Hidden when nothing is coming.
 */
export function UpcomingStrip({
  items,
  serverToday,
  localeTag,
  count,
  calendarHref,
  heading,
  linkLabel,
}: {
  items: CalendarItem[]
  serverToday: Day
  localeTag: string
  count: number
  calendarHref: string
  heading: string
  linkLabel: string
}) {
  const today = useSyncExternalStore(
    noSubscribe,
    () => todayIst(),
    () => serverToday,
  )
  const seen = new Set<string>()
  const next = items
    .filter((i) => (i.endDay ?? i.day) >= today && i.status !== 'cancelled')
    .filter((i) => {
      if (!i.series) return true
      if (seen.has(i.series)) return false
      seen.add(i.series)
      return true
    })
    .slice(0, count)
  if (!next.length) return null

  const fmt = (day: Day, opts: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(localeTag, { timeZone: INDIA_TZ, ...opts }).format(dayAsDate(day))

  return (
    <section className="pt-6 pb-2 sm:pt-8">
      <Container>
        <div className="flex items-end justify-between gap-3">
          {heading && (
            <h2 className="font-heading text-xl font-bold text-primary sm:text-2xl">{heading}</h2>
          )}
          {linkLabel && (
            <Link
              href={calendarHref}
              className="inline-flex h-11 shrink-0 items-center gap-1 text-sm font-semibold text-primary hover:underline"
            >
              {linkLabel}
              <Icon name="arrowRight" className="size-4" />
            </Link>
          )}
        </div>
        <ul className="-mx-4 mt-3 flex snap-x scroll-px-4 [scrollbar-width:none] gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-4 sm:px-0">
          {next.map((item) => {
            const day = item.day < today ? today : item.day
            return (
              <li
                key={item.id}
                className="w-[72%] shrink-0 snap-start min-[420px]:w-[46%] sm:w-auto"
              >
                <Link
                  href={calendarHref}
                  className="flex h-full items-start gap-3 rounded-xl border border-border bg-surface p-3 shadow-sm hover:border-primary"
                >
                  <span
                    className={`flex w-12 shrink-0 flex-col items-center rounded-lg py-1 ${GROUP_STYLE[item.group].soft}`}
                  >
                    <span className="text-xs leading-tight">{fmt(day, { weekday: 'short' })}</span>
                    <span className="text-lg leading-tight font-bold tabular-nums">
                      {fmt(day, { day: 'numeric' })}
                    </span>
                    <span className="text-xs leading-tight">{fmt(day, { month: 'short' })}</span>
                  </span>
                  <span
                    className={`line-clamp-3 min-w-0 text-sm font-semibold text-ink ${item.status !== 'scheduled' ? 'line-through' : ''}`}
                  >
                    {item.title}
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      </Container>
    </section>
  )
}
