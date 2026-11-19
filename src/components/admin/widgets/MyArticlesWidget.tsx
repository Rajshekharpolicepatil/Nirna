import type { WidgetServerProps } from 'payload'

import { isReporter, isSuperAdmin } from '@/access/roles'

import { listHref, StatCards } from './StatCards'

/**
 * Native dashboard widget (News Reporters): their own articles by status, each a link into the
 * native News list filtered to them, plus their Trash and "write an article".
 */
export async function MyArticlesWidget({ req }: WidgetServerProps) {
  const { payload, user } = req
  if (!user || !(isReporter(user) || isSuperAdmin(user))) return <p>This summary is for News Reporters.</p>
  const mine = { author: { equals: user.id } }
  const as = { overrideAccess: false, user } as const
  const byStatus = (status: string) =>
    payload.count({ collection: 'news', where: { and: [mine, { status: { equals: status } }] }, ...as }).then((r) => r.totalDocs)
  const [drafts, published, unpublished, trashed] = await Promise.all([
    byStatus('draft'),
    byStatus('published'),
    byStatus('unpublished'),
    payload
      .count({ collection: 'news', trash: true, where: { and: [mine, { deletedAt: { exists: true } }] }, ...as })
      .then((r) => r.totalDocs),
  ])
  const status = (s: string) => listHref('news', [mine, { status: { equals: s } }])
  return (
    <StatCards
      heading="My articles"
      stats={[
        { label: 'Write a new article', href: '/admin/collections/news/create' },
        { label: 'Drafts', count: drafts, href: status('draft') },
        { label: 'Published', count: published, href: status('published') },
        { label: 'Unpublished', count: unpublished, href: status('unpublished') },
        { label: 'Deleted (Trash)', count: trashed, href: listHref('news', [mine], { trash: true }) },
        { label: 'All my articles', href: listHref('news', [mine]) },
      ]}
    />
  )
}
