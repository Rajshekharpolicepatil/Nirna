import Link from 'next/link'

import { Container } from '@/components/shared/Container'
import { Icon } from '@/components/shared/Icon'
import { localeTags } from '@/i18n/config'
import { formatEventWhen } from '@/lib/events/dates'
import type { UpcomingEventsBlock as UpcomingEventsBlockProps } from '@/payload-types'
import { getUpcomingEvents } from '@/utilities/newsQueries'
import { docPath } from '@/utilities/routes'

import type { BlockContext } from '../shared'

/** Next published events (only those entered in the CMS). */
export async function UpcomingEventsBlockComponent({ block, locale }: { block: UpcomingEventsBlockProps } & BlockContext) {
  const events = await getUpcomingEvents(locale, block.limit ?? 4)
  const day = new Intl.DateTimeFormat(localeTags[locale], { day: 'numeric', timeZone: 'Asia/Kolkata' })
  const month = new Intl.DateTimeFormat(localeTags[locale], { month: 'short', timeZone: 'Asia/Kolkata' })

  return (
    <section aria-labelledby={`events-${block.id ?? 'x'}`} className="pb-12">
      <Container>
        <h2 id={`events-${block.id ?? 'x'}`} className="font-heading text-2xl font-bold text-primary sm:text-3xl">
          {block.heading}
        </h2>
        {events.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-dashed border-border bg-surface px-5 py-8 text-center text-ink-muted">{block.emptyText}</p>
        ) : (
          <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {events.map((e) => (
              <li key={e.id}>
                <Link
                  href={docPath('events', e.slug, locale)}
                  className="group flex h-full gap-4 rounded-2xl border border-border bg-surface p-4 shadow-sm transition hover:border-primary hover:shadow-md focus-visible:outline-2 focus-visible:outline-primary"
                >
                <time
                  dateTime={e.startDate}
                  className="flex size-16 shrink-0 flex-col items-center justify-center rounded-xl bg-primary text-primary-foreground"
                >
                  <span className="font-heading text-2xl leading-none font-bold">{day.format(new Date(e.startDate))}</span>
                  <span className="text-xs uppercase">{month.format(new Date(e.startDate))}</span>
                </time>
                <div className="min-w-0">
                  <p className="font-semibold text-ink group-hover:text-primary">{e.name}</p>
                  <p className="text-xs text-ink-muted">{formatEventWhen(e.startDate, e.endDate, locale)}</p>
                  {e.location && (
                    <p className="mt-1 inline-flex items-center gap-1 text-xs text-ink-muted">
                      <Icon name="pin" className="size-3.5" />
                      {e.location}
                    </p>
                  )}
                </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Container>
    </section>
  )
}
