import type { WidgetServerProps } from 'payload'

import { isSuperAdmin } from '@/access/roles'
import { EXPIRY_REMINDER_DAYS } from '@/lib/accounts/maintenance'

import { listHref, StatCards } from './StatCards'

/** Native dashboard widget (Super Admin): accounts that need attention, each a link into a list. */
export async function AccountsWidget({ req }: WidgetServerProps) {
  const { payload, user } = req
  if (!isSuperAdmin(user)) return <p>Only the Super Admin sees the accounts summary.</p>
  const as = { overrideAccess: false, user } as const
  const today = new Date()
  const now = today.toISOString()
  const soon = new Date(today.getTime() + EXPIRY_REMINDER_DAYS * 86_400_000).toISOString()
  const count = (collection: 'users' | 'residents' | 'notifications', where?: object) =>
    payload.count({ collection, ...(where && { where: where as never }), ...as }).then((r) => r.totalDocs)
  const [staff, reporters, residents, invited, expiring, deletion, unread] = await Promise.all([
    count('users', { role: { equals: 'staff' } }),
    count('users', { role: { equals: 'reporter' } }),
    count('residents'),
    count('users', { accountStatus: { equals: 'invited' } }),
    count('users', { and: [{ accessExpiresAt: { greater_than: now } }, { accessExpiresAt: { less_than_equal: soon } }] }),
    count('residents', { accountStatus: { equals: 'deletion-requested' } }),
    count('notifications', { and: [{ recipientUser: { equals: user!.id } }, { readAt: { exists: false } }] }),
  ])
  return (
    <StatCards
      heading="Accounts"
      stats={[
        { label: 'Panchayat Staff', count: staff, href: listHref('users', [{ role: { equals: 'staff' } }]) },
        { label: 'News Reporters', count: reporters, href: listHref('users', [{ role: { equals: 'reporter' } }]) },
        { label: 'Residents', count: residents, href: listHref('residents') },
        { label: 'Invitations not accepted', count: invited, href: listHref('users', [{ accountStatus: { equals: 'invited' } }]) },
        {
          label: `Access ending within ${EXPIRY_REMINDER_DAYS} days`,
          count: expiring,
          href: listHref('users', [{ accessExpiresAt: { greater_than: now } }, { accessExpiresAt: { less_than_equal: soon } }]),
        },
        { label: 'Deletion requests', count: deletion, href: listHref('residents', [{ accountStatus: { equals: 'deletion-requested' } }]) },
        { label: 'Unread notifications', count: unread, href: listHref('notifications', [{ readAt: { exists: false } }]) },
      ]}
    />
  )
}
