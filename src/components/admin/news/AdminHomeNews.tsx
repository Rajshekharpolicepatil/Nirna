import Link from 'next/link'
import type { ServerProps } from 'payload'

import { isSuperAdmin } from '@/access/roles'

/** Admin home (Super Admin): a shortcut into News Management, with items waiting for review. */
export async function AdminHomeNews({ payload, user }: ServerProps) {
  if (!user || !isSuperAdmin(user)) return null
  const pending = await payload.count({
    collection: 'news',
    where: { status: { equals: 'pending-review' } },
    overrideAccess: false,
    user,
  })
  return (
    <div className="nrd">
      <div className="nrd-hero">
        <div>
          <p className="nrd-hero__eyebrow">News Management</p>
          <h2 className="nrd-hero__title">
            {pending.totalDocs > 0
              ? `${pending.totalDocs} external article${pending.totalDocs === 1 ? '' : 's'} waiting for review`
              : 'All news in one place'}
          </h2>
        </div>
        <div className="nnm-hero-actions">
          <Link className="nrd-btn nrd-btn--primary" href={pending.totalDocs > 0 ? '/admin/news?tab=pending' : '/admin/news'}>
            Open News Management
          </Link>
          <Link className="nrd-btn nrd-btn--light" href="/admin/reporters">
            Reporters
          </Link>
        </div>
      </div>
    </div>
  )
}
