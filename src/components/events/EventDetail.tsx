import Link from 'next/link'
import type { ReactNode } from 'react'

import { RichText } from '@/components/RichText'
import { Container } from '@/components/shared/Container'
import { Icon } from '@/components/shared/Icon'
import { type Crumb, PageBanner } from '@/components/shared/PageBanner'
import { PlaceholderImage } from '@/components/shared/PlaceholderImage'
import type { Locale } from '@/i18n/config'
import type { Dictionary } from '@/i18n/dictionaries/en'
import type { UpcomingEventsBlock } from '@/payload-types'
import type { ResolvedImage } from '@/utilities/media'

export type EventLabels = NonNullable<UpcomingEventsBlock['detail']>

type RichValue = Parameters<typeof RichText>[0]['data']

/** One event, reduced to what its page shows (empty parts are left out). */
export type EventEntry = {
  name: string
  when: string
  startDate: string
  location?: string
  place?: { name: string; href: string }
  description?: unknown
  images: ResolvedImage[]
  ended: boolean
}

/** An event's own page (/events/<slug>); words come from the Upcoming events box (CMS). */
export function EventDetail({
  entry,
  crumbs,
  backHref,
  labels,
  locale,
  t,
}: {
  entry: EventEntry
  /** Trail after Home, e.g. Village Updates (with link). */
  crumbs: Crumb[]
  backHref: string
  labels: EventLabels
  locale: Locale
  t: Dictionary
}) {
  const { images } = entry
  return (
    <>
      <PageBanner
        title={entry.name}
        subtitle={entry.when}
        image={images[0]}
        accentLine
        crumbs={[...crumbs, { label: entry.name }]}
        locale={locale}
        t={t}
      />

      <Container className="grid gap-8 py-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-10">
        <div className="min-w-0 space-y-8">
          {entry.ended && labels.endedNotice && (
            <p className="rounded-xl bg-surface-muted px-4 py-3 text-sm text-ink-muted" role="note">
              {labels.endedNotice}
            </p>
          )}

          {entry.description ? (
            <div className="text-ink">
              <RichText data={entry.description as RichValue} locale={locale} enableGutter={false} />
            </div>
          ) : null}

          {images.length > 1 && (
            <Section heading={labels.galleryHeading}>
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {images.slice(1).map((image, i) => (
                  <li key={`${image.src}-${i}`}>
                    <PlaceholderImage
                      image={image}
                      illustrativeLabel={t.placeholder.illustrative}
                      placeholderAlt={entry.name}
                      label={t.placeholder.photo}
                      sizes="(min-width: 1024px) 20vw, 45vw"
                      className="aspect-[4/3] rounded-xl"
                    />
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </div>

        <aside className="space-y-5">
          <dl className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-(--shadow-card)">
            <div className="flex gap-2 text-sm text-ink">
              <Icon name="calendar" className="mt-0.5 size-4 shrink-0 text-primary" />
              <div>
                {labels.whenLabel && <dt className="font-semibold">{labels.whenLabel}</dt>}
                <dd>
                  <time dateTime={entry.startDate}>{entry.when}</time>
                </dd>
              </div>
            </div>
            {(entry.location || entry.place) && (
              <div className="flex gap-2 text-sm text-ink">
                <Icon name="pin" className="mt-0.5 size-4 shrink-0 text-primary" />
                <div className="space-y-1">
                  {labels.whereLabel && <dt className="font-semibold">{labels.whereLabel}</dt>}
                  {entry.location && <dd>{entry.location}</dd>}
                  {entry.place && (
                    <dd>
                      <Link href={entry.place.href} className="font-semibold text-primary hover:underline">
                        {entry.location ? labels.placeLinkLabel || entry.place.name : entry.place.name}
                      </Link>
                    </dd>
                  )}
                </div>
              </div>
            )}
          </dl>

          {labels.backLabel && (
            <Link href={backHref} className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline">
              <Icon name="arrowRight" className="size-4 rotate-180" />
              {labels.backLabel}
            </Link>
          )}
        </aside>
      </Container>
    </>
  )
}

function Section({ heading, children }: { heading?: string | null; children: ReactNode }) {
  return (
    <section>
      {heading && <h2 className="mb-3 font-heading text-2xl font-bold text-primary sm:text-3xl">{heading}</h2>}
      <div className="text-ink">{children}</div>
    </section>
  )
}
