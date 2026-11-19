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
  const [pending, published, drafts, unpublished, trashed] = await Promise.all([
    byStatus('pending-review'),
    byStatus('published'),
    byStatus('draft'),
    byStatus('unpublished'),
    payload.count({ collection: 'news', trash: true, where: { deletedAt: { exists: true } }, ...as }).then((r) => r.totalDocs),
  ])
  const status = (s: string) => listHref('news', [{ status: { equals: s } }])
  return (
    <StatCards
      heading="News overview"
      note="External items the automatic rules were unsure about wait in “Pending review”. Approve by setting Status to Published (one or many at once)."
      stats={[
        { label: 'Pending review', count: pending, href: status('pending-review') },
        { label: 'Published', count: published, href: status('published') },
        { label: 'Drafts', count: drafts, href: status('draft') },
        { label: 'Unpublished', count: unpublished, href: status('unpublished') },
        { label: 'In the Trash', count: trashed, href: listHref('news', [], { trash: true }) },
        { label: 'News sources & Sync now', href: listHref('news-sources') },
        { label: 'Sync history', href: listHref('news-sync-logs') },
      ]}
    />
  )
}
