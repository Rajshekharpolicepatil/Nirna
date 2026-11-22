import Link from 'next/link'
import type { ReactNode } from 'react'

import { logoutResident } from '@/actions/account'
import { accountHref } from '@/auth/paths'
import { KeepSignedIn } from '@/components/account/KeepSignedIn'
import { PendingButton } from '@/components/account/PendingButton'
import { UnreadSync } from '@/components/account/UnreadSync'
import { UnreadBadge } from '@/components/layout/AccountButton'
import { complaintsTexts, historyTexts, servicesTexts } from '@/components/residentServices/data'
import { Container } from '@/components/shared/Container'
import { Icon, type IconName } from '@/components/shared/Icon'
import { fill } from '@/email/layout'
import type { AccountTexts } from '@/email/texts'
import type { Locale } from '@/i18n/config'
import type { Resident } from '@/payload-types'

export type AccountPage = 'overview' | 'notifications' | 'settings' | 'feedback' | 'projects' | 'complaints' | 'submissions'

/** First letter of the first two words of the name (works for Kannada letters too). */
function initials(name: string) {
  const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => segmenter.segment(word)[Symbol.iterator]().next().value?.segment ?? '')
    .join('')
    .toUpperCase()
}

export const formatDate = (iso: string, locale: Locale, options: Intl.DateTimeFormatOptions) =>
  new Date(iso).toLocaleString(locale === 'kn' ? 'kn-IN' : 'en-IN', {
    timeZone: 'Asia/Kolkata',
    ...options,
  })

/**
 * The frame of every Resident Dashboard page: a welcome banner with Sign out, and the account menu
 * (a side menu on wide screens, tabs on phones). Each page brings its own title and content.
 */
export async function ResidentShell({
  locale,
  resident,
  t,
  active,
  unread,
  title,
  actions,
  children,
}: {
  locale: Locale
  resident: Resident
  t: AccountTexts
  active: AccountPage
  unread: number
  title: string
  /** Buttons next to the page title (e.g. "Mark all as read"). */
  actions?: ReactNode
  children: ReactNode
}) {
  const d = t.dashboard ?? {}
  const a = t.accountArea ?? {}
  const [servicesWords, complaintsWords, historyWords] = await Promise.all([
    servicesTexts(locale),
    complaintsTexts(locale),
    historyTexts(locale),
  ])
  const services = servicesWords.common ?? {}
  const memberSince = a.memberSince
    ? fill(a.memberSince, {
        date: formatDate(resident.createdAt, locale, { month: 'long', year: 'numeric' }),
      })
    : ''
  const menu: { page: AccountPage; href: string; label: string; icon: IconName }[] = [
    {
      page: 'overview',
      href: accountHref(locale, 'dashboard'),
      label: a.overview ?? '',
      icon: 'grid',
    },
    // Resident Services (Phase 2): everything the resident sent, then each service.
    {
      page: 'submissions',
      href: `/${locale}/resident/submissions`,
      label: historyWords.history?.menu ?? '',
      icon: 'list',
    },
    {
      page: 'complaints',
      href: `/${locale}/resident/complaints`,
      label: complaintsWords.complaints?.menu ?? '',
      icon: 'alert',
    },
    {
      page: 'feedback',
      href: `/${locale}/resident/feedback`,
      label: services.menuFeedback ?? '',
      icon: 'chat',
    },
    {
      page: 'projects',
      href: `/${locale}/resident/project-suggestions`,
      label: services.menuProjects ?? '',
      icon: 'idea',
    },
    {
      page: 'notifications',
      href: `/${locale}/resident/notifications`,
      label: a.notifications ?? '',
      icon: 'bell',
    },
    {
      page: 'settings',
      href: accountHref(locale, 'profile'),
      label: a.settings ?? '',
      icon: 'sliders',
    },
  ]

  return (
    <div className="bg-cream pb-12">
      <KeepSignedIn />
      <UnreadSync count={unread} />
      <div className="bg-primary text-primary-foreground">
        <Container className="flex flex-col gap-5 py-6 sm:flex-row sm:items-center sm:justify-between sm:py-8">
          <div className="flex min-w-0 items-center gap-4">
            <span
              aria-hidden
              className="grid size-14 shrink-0 place-items-center rounded-full bg-accent font-heading text-xl font-bold text-accent-foreground"
            >
              {initials(resident.name || resident.email)}
            </span>
            <div className="min-w-0">
              <p className="font-heading text-xl font-bold break-words sm:text-2xl">
                {fill(d.welcome ?? '', { name: resident.name })}
              </p>
              <p className="mt-1 flex flex-wrap gap-x-2 text-sm text-primary-foreground/85">
                <span className="break-all">{resident.email}</span>
                {memberSince && <span aria-hidden>·</span>}
                {memberSince && <span>{memberSince}</span>}
              </p>
            </div>
          </div>
          <form action={logoutResident}>
            <input type="hidden" name="language" value={locale} />
            <PendingButton className="inline-flex h-11 items-center gap-2 rounded-full border border-primary-foreground/50 px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-foreground hover:text-primary">
              <Icon name="logout" className="size-5" />
              {d.logout}
            </PendingButton>
          </form>
        </Container>
      </div>

      <Container className="pt-6 sm:pt-8">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[14rem_minmax(0,1fr)] lg:items-start">
          <nav aria-label={a.menuLabel ?? undefined} className="min-w-0 lg:sticky lg:top-24">
            {/* Phones: the items wrap onto more lines (all visible, nothing wider than the screen);
                a sideways-scrolling row still made mobile browsers lay the page out wider. */}
            <ul className="flex flex-wrap gap-2 lg:flex-col lg:flex-nowrap lg:rounded-2xl lg:bg-surface lg:p-2 lg:shadow-(--shadow-card)">
              {menu.map((item) => {
                const current = item.page === active
                return (
                  <li key={item.page} className="shrink-0">
                    <Link
                      href={item.href}
                      aria-current={current ? 'page' : undefined}
                      className={`flex h-11 items-center gap-2.5 rounded-full px-4 text-sm font-semibold whitespace-nowrap transition-colors lg:rounded-xl ${
                        current
                          ? 'bg-primary text-primary-foreground lg:bg-primary-soft lg:text-primary'
                          : 'bg-surface text-ink hover:text-primary lg:bg-transparent lg:hover:bg-surface-muted'
                      }`}
                    >
                      <Icon name={item.icon} className="size-5 shrink-0" />
                      <span>{item.label}</span>
                      {item.page === 'notifications' && (
                        <UnreadBadge
                          count={unread}
                          label={`{count} ${a.unreadTile ?? ''}`.trim()}
                          className="ml-auto"
                        />
                      )}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </nav>

          <div className="min-w-0">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <h1 className="font-heading text-2xl font-bold text-primary sm:text-3xl">{title}</h1>
              {actions}
            </div>
            {children}
          </div>
        </div>
      </Container>
    </div>
  )
}

/** A white card on the account pages. */
export function AccountPanel({
  heading,
  id,
  action,
  tone = 'plain',
  children,
}: {
  heading?: string | null
  id?: string
  action?: ReactNode
  tone?: 'plain' | 'danger'
  children: ReactNode
}) {
  return (
    <section
      aria-labelledby={heading && id ? id : undefined}
      className={`scroll-mt-28 rounded-2xl bg-surface p-5 shadow-(--shadow-card) sm:p-6 ${tone === 'danger' ? 'border border-red-200' : ''}`}
    >
      {(heading || action) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          {heading && (
            <h2
              id={id}
              className={`font-heading text-xl font-bold ${tone === 'danger' ? 'text-red-800' : 'text-primary'}`}
            >
              {heading}
            </h2>
          )}
          {action}
        </div>
      )}
      {children}
    </section>
  )
}
