import Link from 'next/link'

import { Icon } from '@/components/shared/Icon'
import { PlaceholderImage } from '@/components/shared/PlaceholderImage'
import type { Locale } from '@/i18n/config'
import type { Dictionary } from '@/i18n/dictionaries/en'
import type { ResolvedImage } from '@/utilities/media'

export type Crumb = { label: string; href?: string }

/**
 * Green banner at the top of inner pages: photo (or placeholder), title, subtitle and breadcrumb
 * (Home / …crumbs; the last crumb is the current page). `plain`: green only, no picture and a
 * compact height — for pages that show their own picture whole just below (event posters).
 */
export function PageBanner({
  title,
  subtitle,
  subtitleLang,
  image,
  accentLine,
  crumbs,
  plain = false,
  locale,
  t,
}: {
  title: string
  subtitle?: string | null
  /** `lang` of the subtitle when it is in the other language (e.g. a temple's Kannada name). */
  subtitleLang?: string
  image?: ResolvedImage
  accentLine?: boolean | null
  /** Omit to hide the breadcrumb. */
  crumbs?: Crumb[]
  plain?: boolean
  locale: Locale
  t: Dictionary
}) {
  return (
    <section
      aria-labelledby="page-hero-title"
      className={`relative isolate ${plain ? 'bg-primary' : ''}`}
    >
      {!plain && (
        <div className="absolute inset-0 -z-10">
          <PlaceholderImage
            image={image}
            illustrativeLabel={t.placeholder.illustrative}
            placeholderAlt={t.placeholder.photoAlt(title)}
            label={t.placeholder.photo}
            labelClassName="top-3 right-3"
            tone="dark"
            priority
            sizes="100vw"
            className="size-full"
          />
        </div>
      )}
      {!plain && (
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-gradient-to-r from-primary/90 via-primary/55 to-primary/5"
        />
      )}

      <div
        className={`mx-auto flex max-w-6xl flex-col justify-center px-4 sm:px-6 lg:px-8 ${plain ? 'py-6 sm:py-10' : 'min-h-60 py-12 sm:min-h-72'}`}
      >
        <h1
          id="page-hero-title"
          className={`max-w-2xl font-heading leading-tight font-bold text-white drop-shadow-sm ${plain ? 'text-2xl sm:text-4xl' : 'text-4xl sm:text-5xl'}`}
        >
          {title}
        </h1>
        {subtitle && (
          <p lang={subtitleLang} className="mt-3 max-w-xl text-lg text-white/95 sm:text-xl">
            {subtitle}
          </p>
        )}
        {accentLine && (
          <span
            aria-hidden
            className={`${plain ? 'mt-3' : 'mt-5'} block h-1 w-20 rounded-full bg-accent`}
          />
        )}

        {crumbs && crumbs.length > 0 && (
          <nav aria-label={t.breadcrumb.label} className={plain ? 'mt-4' : 'mt-6'}>
            <ol className="flex flex-wrap items-center gap-2 text-sm text-white/90">
              <li>
                <Link href={`/${locale}`} className="inline-flex hover:text-white">
                  <Icon name="home" className="size-5" title={t.breadcrumb.home} />
                </Link>
              </li>
              {crumbs.map((crumb, i) => {
                const last = i === crumbs.length - 1
                return (
                  <li key={`${crumb.label}-${i}`} className="flex items-center gap-2">
                    <span aria-hidden>/</span>
                    {last || !crumb.href ? (
                      <span aria-current={last ? 'page' : undefined}>{crumb.label}</span>
                    ) : (
                      <Link href={crumb.href} className="hover:text-white hover:underline">
                        {crumb.label}
                      </Link>
                    )}
                  </li>
                )
              })}
            </ol>
          </nav>
        )}
      </div>
    </section>
  )
}
