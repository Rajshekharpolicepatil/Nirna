import { markNotificationRead } from '@/actions/residentAccount'
import { formatDate } from '@/components/account/ResidentShell'
import { Icon, type IconName } from '@/components/shared/Icon'
import { fill } from '@/email/layout'
import type { AccountTexts as AccountText } from '@/email/texts'
import type { Locale } from '@/i18n/config'
import type { Notification } from '@/payload-types'

/** A small picture per kind of notice, so the list can be scanned at a glance. */
const CATEGORY_ICON: Partial<Record<Notification['category'], IconName>> = {
  emergency: 'alert',
  complaint: 'alert',
  feedback: 'chat',
  project: 'idea',
  meeting: 'calendar',
  event: 'calendar',
  scheme: 'info',
  announcement: 'megaphone',
  account: 'account',
}

/**
 * A resident's notifications, newest first. Unread ones stand out; emergency alerts are marked in
 * red and always listed. When a notice is not available in the resident's chosen language, that is
 * said plainly.
 */
export function NotificationList({
  items,
  t,
  wanted,
  locale,
}: {
  items: Notification[]
  t: NonNullable<AccountText['notifications']>
  wanted: Locale
  locale: Locale
}) {
  if (!items.length) {
    return (
      <div className="flex items-center gap-3 rounded-xl bg-surface-muted px-4 py-5 text-sm text-ink-muted">
        <Icon name="check" className="size-5 shrink-0 text-primary" />
        <p>{t.empty}</p>
      </div>
    )
  }
  const languageName = wanted === 'kn' ? 'ಕನ್ನಡ' : 'English'
  return (
    <ul className="flex flex-col gap-2">
      {items.map((n) => {
        const unread = !n.readAt
        const emergency = n.category === 'emergency'
        return (
          <li
            key={n.id}
            className={`flex gap-3 rounded-xl border p-3 sm:p-4 ${
              emergency && unread
                ? 'border-red-200 bg-red-50'
                : unread
                  ? 'border-primary/20 bg-primary-soft/60'
                  : 'border-border bg-surface'
            }`}
          >
            <span
              className={`grid size-10 shrink-0 place-items-center rounded-full ${
                emergency ? 'bg-red-100 text-red-800' : 'bg-surface text-primary ring-1 ring-border'
              }`}
            >
              <Icon name={CATEGORY_ICON[n.category] ?? 'bell'} className="size-5" />
            </span>
            <div className="min-w-0 flex-1" lang={n.language ?? undefined}>
              <div className="flex flex-wrap items-center gap-2">
                {emergency && (
                  <span className="rounded-full bg-red-700 px-2 py-0.5 text-xs font-bold text-white">
                    {t.emergency}
                  </span>
                )}
                {unread && (
                  <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-bold text-primary-foreground">
                    {t.unread}
                  </span>
                )}
                <time dateTime={n.createdAt} className="text-xs text-ink-muted">
                  {formatDate(n.createdAt, locale, { dateStyle: 'medium', timeStyle: 'short' })}
                </time>
              </div>
              <p className={`mt-1 break-words text-ink ${unread ? 'font-semibold' : ''}`}>
                {n.link ? (
                  <a
                    href={n.link}
                    className="underline-offset-4 hover:text-primary hover:underline"
                  >
                    {n.title}
                  </a>
                ) : (
                  n.title
                )}
              </p>
              {n.message && (
                <p className="mt-1 text-sm whitespace-pre-line text-ink-muted">{n.message}</p>
              )}
              {n.language && n.language !== wanted && t.notTranslated && (
                <p className="mt-1 text-xs text-ink-muted italic">
                  {fill(t.notTranslated, { language: languageName })}
                </p>
              )}
              {unread && (
                <form action={markNotificationRead} className="mt-2">
                  <input type="hidden" name="id" value={n.id} />
                  <button
                    type="submit"
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-surface px-3 text-xs font-semibold whitespace-nowrap text-ink hover:border-primary hover:text-primary"
                  >
                    <Icon name="check" className="size-4" />
                    {t.markRead}
                  </button>
                </form>
              )}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
