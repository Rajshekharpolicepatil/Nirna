import { notFound, redirect } from 'next/navigation'

import { markAllNotificationsRead } from '@/actions/residentAccount'
import { accountHref } from '@/auth/paths'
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
import { historyTexts } from '@/components/residentServices/data'
import { Pager, pageFrom } from '@/components/residentServices/Pager'
import { Icon } from '@/components/shared/Icon'
import { isLocale } from '@/i18n/config'

export async function generateMetadata({ params }: PageProps<'/[locale]/resident/notifications'>) {
  const { locale } = await params
  return isLocale(locale)
    ? accountMetadata((await accountTexts(locale)).notifications?.heading)
    : {}
}

const PER_PAGE = 20

/** All of the resident's notifications, newest first, 20 a page (Phase 2, Stage 2.6). */
export default async function ResidentNotificationsPage({
  params,
  searchParams,
}: PageProps<'/[locale]/resident/notifications'>) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const resident = await getSignedInResident()
  if (!resident) redirect(accountHref(locale, 'login'))
  const page = pageFrom((await searchParams).page)
  const [t, notices, unread, h] = await Promise.all([
    accountTexts(locale),
    residentNotifications(resident, PER_PAGE, page),
    residentUnreadCount(resident),
    historyTexts(locale),
  ])
  const base = `/${locale}/resident/notifications`
  const href = (p: number) => (p > 1 ? `${base}?page=${p}` : base)
  // Past the last page (an old bookmark, or notices deleted): the last page there is.
  if (notices.totalPages > 0 && page > notices.totalPages) redirect(href(notices.totalPages))
  const markAll = t.accountArea?.markAllRead
  return (
    <ResidentShell
      locale={locale}
      resident={resident}
      t={t}
      active="notifications"
      unread={unread}
      title={t.notifications?.heading ?? ''}
      actions={
        unread > 0 && markAll ? (
          <form action={markAllNotificationsRead}>
            <PendingButton className="inline-flex h-10 items-center gap-1.5 rounded-full border border-primary bg-surface px-4 text-sm font-semibold text-primary hover:bg-primary-soft">
              <Icon name="check" className="size-4" />
              {markAll}
            </PendingButton>
          </form>
        ) : undefined
      }
    >
      <AccountPanel>
        <NotificationList
          items={notices.docs}
          t={t.notifications ?? {}}
          wanted={resident.preferredLanguage === 'en' ? 'en' : 'kn'}
          locale={locale}
        />
        <Pager page={notices.page ?? page} totalPages={notices.totalPages} href={href} w={h.history ?? {}} />
      </AccountPanel>
    </ResidentShell>
  )
}
