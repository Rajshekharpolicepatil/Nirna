import Link from 'next/link'
import type { ReactNode } from 'react'

import { RichText } from '@/components/RichText'
import { Container } from '@/components/shared/Container'
import { Icon } from '@/components/shared/Icon'
import { type Crumb, PageBanner } from '@/components/shared/PageBanner'
import { PlaceholderImage } from '@/components/shared/PlaceholderImage'
import { ShareBar, type ShareLabels } from '@/components/shared/ShareBar'
import {
  DownloadPictureButton,
  type PosterLabels,
  PosterViewer,
} from '@/components/shared/PosterViewer'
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

/** Words for sharing (from the Village Updates page box, CMS) and the event's address. */
export type EventShare = {
  url: string
  siteName?: string
  labels: ShareLabels
}

/**
 * An event's own page (/events/<slug>); words come from the Upcoming events box (CMS).
 * Phone first: title, then the poster whole (tap: full screen, zoom, download), then when and
 * where with Share and Download, then the programme. On wide screens the details sit beside it.
 */
export function EventDetail({
  entry,
  crumbs,
  backHref,
  labels,
  share,
  poster,
  fileName,
  locale,
  t,
}: {
  entry: EventEntry
  /** Trail after Home, e.g. Village Updates (with link). */
  crumbs: Crumb[]
  backHref: string
  labels: EventLabels
  share: EventShare
  poster: PosterLabels
  /** File name for Download, e.g. "jatra-2026.jpeg". */
  fileName: string
  locale: Locale
  t: Dictionary
}) {
  const { images } = entry
  const main = images[0]
  return (
    <>
      <PageBanner
        title={entry.name}
        subtitle={entry.when}
        plain
        accentLine
        crumbs={[...crumbs, { label: entry.name }]}
        locale={locale}
        t={t}
      />

      <Container className="grid gap-6 py-6 sm:py-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-10">
        <div className="min-w-0 space-y-4 lg:col-start-1 lg:row-start-1">
          {entry.ended && labels.endedNotice && (
            <p className="rounded-xl bg-surface-muted px-4 py-3 text-sm text-ink-muted" role="note">
              {labels.endedNotice}
            </p>
          )}
          {main && (
            <PosterViewer
              image={main}
              fileName={fileName}
              labels={{ ...poster, illustrative: t.placeholder.illustrative }}
              sizes="(min-width: 1024px) 720px, 100vw"
              priority
              className={main.width && main.height ? 'rounded-2xl' : 'aspect-[4/3] rounded-2xl'}
            />
          )}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start">
          <dl className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-(--shadow-card)">
            <div className="flex gap-2 text-ink">
              <Icon name="calendar" className="mt-0.5 size-5 shrink-0 text-primary" />
              <div>
                {labels.whenLabel && <dt className="text-sm font-semibold">{labels.whenLabel}</dt>}
                <dd>
                  <time dateTime={entry.startDate}>{entry.when}</time>
                </dd>
              </div>
            </div>
            {(entry.location || entry.place) && (
              <div className="flex gap-2 text-ink">
                <Icon name="pin" className="mt-0.5 size-5 shrink-0 text-primary" />
                <div className="space-y-1">
                  {labels.whereLabel && (
                    <dt className="text-sm font-semibold">{labels.whereLabel}</dt>
                  )}
                  {entry.location && <dd>{entry.location}</dd>}
                  {entry.place && (
                    <dd>
                      <Link
                        href={entry.place.href}
                        className="font-semibold text-primary hover:underline"
                      >
                        {entry.location
                          ? labels.placeLinkLabel || entry.place.name
                          : entry.place.name}
                      </Link>
                    </dd>
                  )}
                </div>
              </div>
            )}
          </dl>

          {main && poster.download && (
            <DownloadPictureButton
              src={main.fullSrc ?? main.src}
              fileName={fileName}
              label={poster.download}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full border border-primary bg-surface px-5 font-semibold text-primary hover:bg-primary-soft"
            />
          )}
          <ShareBar
            url={share.url}
            title={entry.name}
            detail={[entry.when, entry.location || entry.place?.name].filter(Boolean).join(' · ')}
            siteName={share.siteName}
            labels={share.labels}
          />

          {labels.backLabel && (
            <Link
              href={backHref}
              className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
            >
              <Icon name="arrowRight" className="size-4 rotate-180" />
              {labels.backLabel}
            </Link>
          )}
        </aside>

        <div className="min-w-0 space-y-8 lg:col-start-1 lg:row-start-2">
          {entry.description ? (
            <div className="text-ink">
              <RichText
                data={entry.description as RichValue}
                locale={locale}
                enableGutter={false}
              />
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
      </Container>
    </>
  )
}

function Section({ heading, children }: { heading?: string | null; children: ReactNode }) {
  return (
    <section>
      {heading && (
        <h2 className="mb-3 font-heading text-2xl font-bold text-primary sm:text-3xl">{heading}</h2>
      )}
      <div className="text-ink">{children}</div>
    </section>
  )
}
