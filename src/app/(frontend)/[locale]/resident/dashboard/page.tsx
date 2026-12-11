import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'

import { cancelDeletion, markAllNotificationsRead } from '@/actions/residentAccount'
import { accountHref } from '@/auth/paths'
import { JIOAICLOUD_URL } from '@/components/admin/JioAICloudLink'
import { getSignedInResident } from '@/auth/residentSession'
import {
  accountMetadata,
  accountTexts,
  residentNotifications,
  residentUnreadCount,
} from '@/components/account/accountTexts'
import { NotificationList } from '@/components/account/NotificationList'
import { PendingButton } from '@/components/account/PendingButton'
import { AccountPanel, ResidentShell } from '@/components/account/ResidentShell'
import { historyTexts, ownHistory, servicesTexts } from '@/components/residentServices/data'
import { SubmissionList } from '@/components/residentServices/SubmissionList'
import { Icon, type IconName } from '@/components/shared/Icon'
import { fill } from '@/email/layout'
import { isLocale } from '@/i18n/config'

export async function generateMetadata({ params }: PageProps<'/[locale]/resident/dashboard'>) {
  const { locale } = await params
  return isLocale(locale) ? accountMetadata((await accountTexts(locale)).dashboard?.heading) : {}
}

const textLink =
  'inline-flex items-center gap-1 text-sm font-semibold text-primary underline-offset-4 hover:underline'

/**
 * Resident Dashboard overview: reminders, a short summary, the latest notices, the resident's
 * details and the village services (shown as "coming soon" until each one opens).
 */
export default async function ResidentDashboardPage({
  params,
}: PageProps<'/[locale]/resident/dashboard'>) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const resident = await getSignedInResident()
  if (!resident) redirect(accountHref(locale, 'login'))
  const [t, notices, unread, servicesWords, historyWords, recent] = await Promise.all([
    accountTexts(locale),
    residentNotifications(resident, 4),
    residentUnreadCount(resident),
    servicesTexts(locale),
    historyTexts(locale),
    ownHistory(resident, { limit: 3 }),
  ])
  const h = historyWords.history ?? {}
  const d = t.dashboard ?? {}
  const s = t.dashboardSections ?? {}
  const a = t.accountArea ?? {}
  const del = t.deletion ?? {}
  const wanted = resident.preferredLanguage === 'en' ? 'en' : 'kn'
  const settings = accountHref(locale, 'profile')
  const notificationsHref = `/${locale}/resident/notifications`
  const deletionRequested = resident.accountStatus === 'deletion-requested'
  const rejected =
    resident.deletionRequest?.decision === 'rejected'
      ? resident.deletionRequest.decisionReason
      : null
  const missingDetails = !resident.mobile || !resident.ward

  const tiles: {
    label?: string | null
    value: string
    href: string
    icon: IconName
    tone?: 'good' | 'warn'
  }[] = [
    { label: a.unreadTile, value: String(unread), href: notificationsHref, icon: 'bell' },
    {
      label: a.languageTile,
      value: wanted === 'kn' ? 'ಕನ್ನಡ' : 'English',
      href: `${settings}#details`,
      icon: 'globe',
    },
    {
      label: a.statusTile,
      value: (deletionRequested ? a.statusDeletion : a.statusActive) ?? '',
      href: deletionRequested ? `${settings}#delete` : settings,
      icon: deletionRequested ? 'alert' : 'check',
      tone: deletionRequested ? 'warn' : 'good',
    },
  ]
  const details: { label?: string | null; value?: string | null; icon: IconName }[] = [
    { label: d.emailLabel, value: resident.email, icon: 'mail' },
    { label: d.mobileLabel, value: resident.mobile, icon: 'phone' },
    { label: d.wardLabel, value: resident.ward, icon: 'pin' },
  ]
  // A service card becomes a link only once that service is open (all three from Stage 2.4).
  const services: { heading?: string | null; text?: string | null; icon: IconName; href?: string }[] = [
    { heading: s.complaints, text: a.complaintsText, icon: 'alert', href: `/${locale}/resident/complaints` },
    { heading: s.feedback, text: a.feedbackText, icon: 'chat', href: `/${locale}/resident/feedback` },
    { heading: s.suggestions, text: a.suggestionsText, icon: 'idea', href: `/${locale}/resident/project-suggestions` },
  ]
  const openLabel = servicesWords.common?.openService

  return (
    <ResidentShell
      locale={locale}
      resident={resident}
      t={t}
      active="overview"
      unread={unread}
      title={d.heading ?? ''}
    >
      <div className="flex flex-col gap-5">
        {deletionRequested && (
          <div
            role="status"
            className="flex flex-col gap-3 rounded-2xl border border-accent bg-warning-bg p-4 text-sm text-warning-ink sm:flex-row sm:items-center sm:justify-between"
          >
            <p className="flex items-start gap-2">
              <Icon name="alert" className="mt-0.5 size-5 shrink-0" />
              {del.pending}
            </p>
            <form action={cancelDeletion}>
              <button
                type="submit"
                className="h-10 rounded-full border border-warning-ink/40 bg-surface px-4 font-semibold whitespace-nowrap text-ink hover:border-primary"
              >
                {del.cancel}
              </button>
            </form>
          </div>
        )}
        {rejected && resident.accountStatus === 'active' && del.rejected && (
          <p className="flex items-start gap-2 rounded-2xl bg-primary-soft p-4 text-sm text-ink">
            <Icon name="info" className="mt-0.5 size-5 shrink-0 text-primary" />
            {fill(del.rejected, { reason: rejected })}
          </p>
        )}
        {missingDetails && a.completeProfile && (
          <div className="flex flex-col gap-3 rounded-2xl border border-accent/60 bg-warning-bg p-4 text-sm text-warning-ink sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-start gap-2">
              <Icon name="info" className="mt-0.5 size-5 shrink-0" />
              {a.completeProfile}
            </p>
            {a.completeProfileLink && (
              <Link
                href={`${settings}#details`}
                className="inline-flex h-10 shrink-0 items-center rounded-full bg-accent px-4 font-semibold text-accent-foreground hover:bg-accent-hover"
              >
                {a.completeProfileLink}
              </Link>
            )}
          </div>
        )}

        <ul className="grid grid-cols-3 gap-2 sm:gap-3">
          {tiles.map((tile) => (
            <li key={tile.icon}>
              <Link
                href={tile.href}
                className="flex h-full flex-col items-start gap-2 rounded-2xl bg-surface p-3 shadow-(--shadow-card) transition-colors hover:bg-primary-soft/50 sm:flex-row sm:items-center sm:gap-3 sm:p-4"
              >
                <span
                  className={`grid size-11 shrink-0 place-items-center rounded-xl ${
                    tile.tone === 'warn'
                      ? 'bg-warning-bg text-warning-ink'
                      : 'bg-primary-soft text-primary'
                  }`}
                >
                  <Icon name={tile.icon} className="size-5" />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs leading-snug font-semibold text-ink-muted">
                    {tile.label}
                  </span>
                  <span className="block text-base font-bold break-words text-ink sm:text-lg">
                    {tile.value}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>

        <AccountPanel
          heading={h.recentHeading}
          id="recent-submissions"
          action={
            recent.totalDocs > 0 && h.seeAll ? (
              <Link href={`/${locale}/resident/submissions`} className={textLink}>
                {h.seeAll}
                <Icon name="arrowRight" className="size-4" />
              </Link>
            ) : undefined
          }
        >
          <SubmissionList items={recent.docs as never} s={servicesWords} locale={locale} showKind h={h} />
        </AccountPanel>

        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <AccountPanel
            heading={t.notifications?.heading}
            id="latest-notices"
            action={
              unread > 0 && a.markAllRead ? (
                <form action={markAllNotificationsRead}>
                  <PendingButton className={textLink}>
                    <Icon name="check" className="size-4" />
                    {a.markAllRead}
                  </PendingButton>
                </form>
              ) : undefined
            }
          >
            <NotificationList
              items={notices.docs}
              t={t.notifications ?? {}}
              wanted={wanted}
              locale={locale}
            />
            {notices.totalDocs > notices.docs.length && s.notificationsLink && (
              <Link href={notificationsHref} className={`mt-4 ${textLink}`}>
                {s.notificationsLink}
                <Icon name="arrowRight" className="size-4" />
              </Link>
            )}
          </AccountPanel>

          <AccountPanel heading={d.profileHeading} id="my-details">
            <dl className="flex flex-col gap-3">
              {details.map((row) => (
                <div key={row.icon} className="flex items-start gap-3">
                  <Icon name={row.icon} className="mt-0.5 size-5 shrink-0 text-primary" />
                  <div className="min-w-0">
                    <dt className="text-xs font-semibold text-ink-muted">{row.label}</dt>
                    <dd
                      className={`break-words ${row.value ? 'text-ink' : 'text-ink-muted italic'}`}
                    >
                      {row.value || d.notProvided}
                    </dd>
                  </div>
                </div>
              ))}
            </dl>
            {a.editDetails && (
              <Link href={`${settings}#details`} className={`mt-5 ${textLink}`}>
                {a.editDetails}
                <Icon name="arrowRight" className="size-4" />
              </Link>
            )}
          </AccountPanel>
        </div>

        <section aria-labelledby="village-services">
          <h2 id="village-services" className="mb-3 font-heading text-xl font-bold text-primary">
            {a.servicesHeading}
          </h2>
          <ul className={`grid gap-3 md:grid-cols-3 ${a.jioAiCloudHeading ? 'xl:grid-cols-4' : ''}`}>
            {services.map((service) =>
              service.href ? (
                <li key={service.icon}>
                  <Link
                    href={service.href}
                    className="flex h-full flex-col gap-2 rounded-2xl border border-primary/30 bg-surface p-4 transition-colors hover:border-primary hover:bg-primary-soft/40"
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="grid size-10 place-items-center rounded-xl bg-primary-soft text-primary">
                        <Icon name={service.icon} className="size-5" />
                      </span>
                      {openLabel && (
                        <span className="inline-flex items-center gap-1 text-sm font-semibold text-primary">
                          {openLabel}
                          <Icon name="arrowRight" className="size-4" />
                        </span>
                      )}
                    </span>
                    <span className="font-semibold text-ink">{service.heading}</span>
                    {service.text && <span className="text-sm text-ink-muted">{service.text}</span>}
                  </Link>
                </li>
              ) : (
                <li
                  key={service.icon}
                  className="flex h-full flex-col gap-2 rounded-2xl border border-dashed border-primary/30 bg-surface/70 p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="grid size-10 place-items-center rounded-xl bg-primary-soft text-primary">
                      <Icon name={service.icon} className="size-5" />
                    </span>
                    {a.comingSoonBadge && (
                      <span className="rounded-full bg-accent/25 px-2.5 py-0.5 text-xs font-semibold text-warning-ink">
                        {a.comingSoonBadge}
                      </span>
                    )}
                  </div>
                  <h3 className="font-semibold text-ink">{service.heading}</h3>
                  {service.text && <p className="text-sm text-ink-muted">{service.text}</p>}
                </li>
              ),
            )}
            {/* JioAICloud: a plain link to jioaicloud.com in a new tab (residents sign in with their
                own Jio account; nothing is shared with it). Hidden when the CMS heading is empty. */}
            {a.jioAiCloudHeading && (
              <li>
                <a
                  href={JIOAICLOUD_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  id="resident-jioaicloud"
                  className="flex h-full flex-col gap-2 rounded-2xl border border-primary/30 bg-surface p-4 transition-colors hover:border-primary hover:bg-primary-soft/40"
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="grid size-10 place-items-center rounded-xl bg-primary-soft text-primary">
                      <Icon name="cloud" className="size-5" />
                    </span>
                    {a.jioAiCloudOpen && (
                      <span className="inline-flex items-center gap-1 text-sm font-semibold text-primary">
                        {a.jioAiCloudOpen}
                        <span aria-hidden="true">↗</span>
                      </span>
                    )}
                  </span>
                  <span className="font-semibold text-ink">{a.jioAiCloudHeading}</span>
                  {a.jioAiCloudText && <span className="text-sm text-ink-muted">{a.jioAiCloudText}</span>}
                  {a.newTab && <span className="sr-only">{a.newTab}</span>}
                </a>
              </li>
            )}
          </ul>
        </section>
      </div>
    </ResidentShell>
  )
}
