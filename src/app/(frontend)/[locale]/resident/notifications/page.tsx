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
import { Icon } from '@/components/shared/Icon'
import { isLocale } from '@/i18n/config'

export async function generateMetadata({ params }: PageProps<'/[locale]/resident/notifications'>) {
  const { locale } = await params
  return isLocale(locale)
    ? accountMetadata((await accountTexts(locale)).notifications?.heading)
    : {}
}

/** All of the resident's notifications (latest 50). */
export default async function ResidentNotificationsPage({
  params,
}: PageProps<'/[locale]/resident/notifications'>) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const resident = await getSignedInResident()
  if (!resident) redirect(accountHref(locale, 'login'))
  const [t, notices, unread] = await Promise.all([
    accountTexts(locale),
    residentNotifications(resident, 50),
    residentUnreadCount(resident),
  ])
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
      </AccountPanel>
    </ResidentShell>
  )
}
