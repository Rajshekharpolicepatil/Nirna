import type { WidgetServerProps } from 'payload'

import { isSuperAdmin } from '@/access/roles'

import { listHref, StatCards } from './StatCards'

/** Native dashboard widget (Super Admin): News at a glance, each a link into the native lists. */
export async function NewsWidget({ req }: WidgetServerProps) {
  const { payload, user } = req
  if (!isSuperAdmin(user)) return <p>Only the Super Admin sees the news summary.</p>
  const as = { overrideAccess: false, user } as const
  const byStatus = (status: string) =>
    payload.count({ collection: 'news', where: { status: { equals: status } }, ...as }).then((r) => r.totalDocs)
  const [pending, published, drafts, unpublished, trashed, archived] = await Promise.all([
    byStatus('pending-review'),
    byStatus('published'),
    byStatus('draft'),
    byStatus('unpublished'),
    payload.count({ collection: 'news', trash: true, where: { deletedAt: { exists: true } }, ...as }).then((r) => r.totalDocs),
    byStatus('archived'),
  ])
  const status = (s: string) => listHref('news', [{ status: { equals: s } }])
  return (
    <StatCards
      heading="Village Updates overview"
      note="Updates written by reporters and staff. Items sent for review wait in “Pending review”."
      stats={[
        { label: 'Pending review', count: pending, href: status('pending-review') },
        { label: 'Published', count: published, href: status('published') },
        { label: 'Drafts', count: drafts, href: status('draft') },
        { label: 'Unpublished', count: unpublished, href: status('unpublished') },
        { label: 'In the Trash', count: trashed, href: listHref('news', [], { trash: true }) },
        { label: 'Archived (old outside news)', count: archived, href: status('archived') },
      ]}
    />
  )
}
