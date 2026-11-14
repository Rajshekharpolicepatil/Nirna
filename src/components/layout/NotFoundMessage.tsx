'use client'

import { usePathname } from 'next/navigation'

import { ButtonLink } from '@/components/shared/ButtonLink'
import { getLocaleFromPathname, locales, localeTags, type Locale } from '@/i18n/config'

export type NotFoundText = {
  title: string
  message: string
  home: string
  map: string
  about: string
}

/**
 * The language comes from the URL (/kn/… or /en/…). Reading it here, on the client side of the
 * page, keeps every route statically rendered — reading request headers in not-found would make
 * the whole [locale] segment dynamic. usePathname also works during server rendering, so the
 * first HTML already has the right language. Unknown prefix → both languages.
 */
export function NotFoundMessage({ texts }: { texts: Record<Locale, NotFoundText> }) {
  const current = getLocaleFromPathname(usePathname() || '')
  const shown: Locale[] = current ? [current] : [...locales]

  return (
    <>
      {shown.map((locale, i) => {
        const t = texts[locale]
        return (
          <div
            key={locale}
            lang={localeTags[locale]}
            className={i > 0 ? 'mt-10 border-t border-primary/15 pt-10' : 'mt-8'}
          >
            {/* Only the first language gets the page's single h1. */}
            {i === 0 ? (
              <h1 className="font-heading text-3xl leading-tight font-bold text-primary sm:text-4xl">
                {t.title}
              </h1>
            ) : (
              <p className="font-heading text-2xl leading-tight font-bold text-primary sm:text-3xl">
                {t.title}
              </p>
            )}
            <span aria-hidden className="mx-auto mt-4 block h-1 w-16 rounded-full bg-accent" />
            <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-ink sm:text-lg">
              {t.message}
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <ButtonLink href={`/${locale}`}>{t.home}</ButtonLink>
              <ButtonLink
                href={`/${locale}/map`}
                className="rounded-full border border-primary px-6 py-2.5 text-primary hover:bg-primary-soft"
                variant="text"
              >
                {t.map}
              </ButtonLink>
              <ButtonLink href={`/${locale}/about`} variant="text">
                {t.about}
              </ButtonLink>
            </div>
          </div>
        )
      })}
    </>
  )
}
