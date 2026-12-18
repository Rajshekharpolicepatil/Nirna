import Link from 'next/link'
import type { ReactNode } from 'react'

import { formatDate } from '@/blocks/shared'
import { PlaceCard } from '@/components/cards/PlaceCard'
import { MiniMap } from '@/components/map/MiniMap'
import { RichText } from '@/components/RichText'
import { Container } from '@/components/shared/Container'
import { Icon } from '@/components/shared/Icon'
import { type Crumb, PageBanner } from '@/components/shared/PageBanner'
import { PlaceholderImage } from '@/components/shared/PlaceholderImage'
import { ShareBar, type ShareLabels } from '@/components/shared/ShareBar'
import type { Locale } from '@/i18n/config'
import type { Dictionary } from '@/i18n/dictionaries/en'
import type { PlaceDirectoryBlock } from '@/payload-types'
import type { ResolvedImage } from '@/utilities/media'
import { directionsUrl } from '@/utilities/routes'

export type DetailLabels = NonNullable<PlaceDirectoryBlock['detail']>

type RichValue = Parameters<typeof RichText>[0]['data']

/** A Place or Facility, reduced to what the detail page shows (only verified / entered parts). */
export type DetailEntry = {
  name: string
  altName?: string
  summary?: string
  images: ResolvedImage[]
  /** Rich-text sections that may be shown (already filtered for verification). */
  sections: { key: string; heading?: string | null; body: unknown }[]
  /** Short lists, e.g. levels / programmes or services. */
  lists: { key: string; heading?: string | null; items: string[] }[]
  locality?: string
  address?: string
  phone?: string
  email?: string
  openingHours?: string
  /** Verified coordinates only. */
  coords?: [number, number]
  verified: boolean
  lastReviewed?: string
}

export type RelatedEntry = {
  key: string
  href: string
  name: string
  altName?: string
  image?: ResolvedImage
  summary?: string
  locality?: string
}

/**
 * Detail page shared by every Places section (temples, education, healthcare, facilities).
 * Headings come from the section's Place Directory block (CMS); empty parts are left out.
 */
export function LocationDetail({
  entry,
  altNameLang,
  related,
  crumbs,
  backHref,
  mapHref,
  labels,
  viewDetailsLabel,
  share,
  locale,
  t,
}: {
  entry: DetailEntry
  altNameLang: string
  related: RelatedEntry[]
  /** Section trail after Home, e.g. Places / Temples (with links). */
  crumbs: Crumb[]
  backHref?: string
  /** Village map with this entry selected (only when it has verified coordinates). */
  mapHref?: string
  labels: DetailLabels
  viewDetailsLabel?: string | null
  /** Share bar: this page's full address and the CMS words. */
  share?: { url: string; siteName: string; labels: ShareLabels }
  locale: Locale
  t: Dictionary
}) {
  const { images, coords } = entry

  return (
    <>
      <PageBanner
        title={entry.name}
        subtitle={entry.altName && entry.altName !== entry.name ? entry.altName : undefined}
        subtitleLang={altNameLang}
        image={images[0]}
        accentLine
        crumbs={[...crumbs, { label: entry.name }]}
        locale={locale}
        t={t}
      />

      <Container className="grid gap-8 py-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-10">
        <div className="min-w-0 space-y-8">
          {!entry.verified && labels.unverifiedNote && (
            <p className="flex items-start gap-2 rounded-xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-ink">
              <Icon name="megaphone" className="mt-0.5 size-4 shrink-0 text-accent-hover" />
              {labels.unverifiedNote}
            </p>
          )}

          {entry.summary && <p className="text-lg leading-relaxed text-ink">{entry.summary}</p>}

          {entry.sections.map((s) => (
            <Section key={s.key} heading={s.heading}>
              <RichText data={s.body as RichValue} locale={locale} enableGutter={false} />
            </Section>
          ))}

          {entry.lists.map((list) => (
            <Section key={list.key} heading={list.heading}>
              <ul className="flex flex-wrap gap-2">
                {list.items.map((item) => (
                  <li
                    key={item}
                    className="rounded-full bg-primary-soft px-4 py-1.5 text-sm font-medium text-ink"
                  >
                    {item}
                  </li>
                ))}
              </ul>
            </Section>
          ))}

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
          {(coords || entry.address || entry.locality) && (
            <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-(--shadow-card)">
              {coords && (
                <div className="h-56">
                  <MiniMap center={coords} zoom={16} label={entry.name} ariaLabel={t.map.ariaLabel} />
                </div>
              )}
              <div className="space-y-3 p-5">
                {labels.locationHeading && (
                  <h2 className="font-heading text-xl font-bold text-primary">
                    {labels.locationHeading}
                  </h2>
                )}
                {(entry.address || entry.locality) && (
                  <div className="flex gap-2 text-sm text-ink">
                    <Icon name="pin" className="mt-0.5 size-4 shrink-0 text-primary" />
                    <div>
                      {labels.addressLabel && <p className="font-semibold">{labels.addressLabel}</p>}
                      {entry.address && <p className="whitespace-pre-line">{entry.address}</p>}
                      {entry.locality && <p className="text-ink-muted">{entry.locality}</p>}
                    </div>
                  </div>
                )}
                {coords && mapHref && labels.viewOnMapLabel && (
                  <Link
                    href={mapHref}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-primary px-5 py-2.5 text-sm font-semibold text-primary hover:bg-primary-soft"
                  >
                    <Icon name="map" className="size-4" />
                    {labels.viewOnMapLabel}
                  </Link>
                )}
                {coords && labels.directionsLabel && (
                  <a
                    href={directionsUrl(coords[0], coords[1])}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm hover:bg-primary-hover"
                  >
                    <Icon name="navigation" className="size-4" />
                    {labels.directionsLabel}
                  </a>
                )}
              </div>
            </div>
          )}

          {(entry.phone || entry.email || entry.openingHours) && (
            <div className="space-y-2 rounded-2xl border border-border bg-surface p-5 shadow-sm">
              {labels.contactHeading && (
                <h2 className="font-heading text-xl font-bold text-primary">
                  {labels.contactHeading}
                </h2>
              )}
              {entry.phone && (
                <a
                  href={`tel:${entry.phone.replace(/\s+/g, '')}`}
                  className="flex items-center gap-2 text-sm text-ink hover:text-primary"
                >
                  <Icon name="phone" className="size-4 text-primary" />
                  {labels.phoneLabel && <span className="sr-only">{labels.phoneLabel}: </span>}
                  {entry.phone}
                </a>
              )}
              {entry.email && (
                <a
                  href={`mailto:${entry.email}`}
                  className="flex items-center gap-2 text-sm break-all text-ink hover:text-primary"
                >
                  <Icon name="mail" className="size-4 shrink-0 text-primary" />
                  {labels.emailLabel && <span className="sr-only">{labels.emailLabel}: </span>}
                  {entry.email}
                </a>
              )}
              {entry.openingHours && (
                <p className="flex items-center gap-2 text-sm text-ink">
                  <Icon name="calendar" className="size-4 shrink-0 text-primary" />
                  {labels.openingHoursLabel && (
                    <span className="font-semibold">{labels.openingHoursLabel}:</span>
                  )}
                  {entry.openingHours}
                </p>
              )}
            </div>
          )}

          {entry.lastReviewed && labels.lastReviewedLabel && (
            <p className="flex items-center gap-2 text-xs text-ink-muted">
              <Icon name="calendar" className="size-4" />
              {labels.lastReviewedLabel}: {formatDate(entry.lastReviewed, locale)}
            </p>
          )}

          {share && (
            <ShareBar
              url={share.url}
              title={entry.name}
              detail={entry.locality}
              siteName={share.siteName}
              labels={share.labels}
            />
          )}

          {backHref && labels.backLabel && (
            <Link
              href={backHref}
              className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
            >
              <Icon name="arrowRight" className="size-4 rotate-180" />
              {labels.backLabel}
            </Link>
          )}
        </aside>
      </Container>

      {related.length > 0 && (
        <section className="bg-surface-muted py-10">
          <Container>
            {labels.relatedHeading && (
              <h2 className="font-heading text-2xl font-bold text-primary sm:text-3xl">
                {labels.relatedHeading}
              </h2>
            )}
            <ul className="mt-5 grid grid-cols-1 gap-5 min-[420px]:grid-cols-2 md:grid-cols-3">
              {related.map((doc) => (
                <li key={doc.key}>
                  <PlaceCard
                    href={doc.href}
                    name={doc.name}
                    altName={doc.altName}
                    altNameLang={altNameLang}
                    image={doc.image}
                    placeholderAlt={t.placeholder.photoAlt(doc.name)}
                    placeholderLabel={t.placeholder.photo}
                    illustrativeLabel={t.placeholder.illustrative}
                    description={doc.summary}
                    location={doc.locality}
                    actionLabel={viewDetailsLabel}
                  />
                </li>
              ))}
            </ul>
          </Container>
        </section>
      )}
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
