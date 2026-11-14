'use client'

import Link from 'next/link'

import { changeNewsStatus, purgeNews, restoreNews, trashNews } from '@/actions/newsAdmin'

import { ConfirmAction } from './ConfirmAction'

/** Actions for one article, depending on its state. */
export function NewsRowActions({ id, title, status, deleted }: { id: number; title: string; status: string; deleted: boolean }) {
  if (deleted) {
    return (
      <div className="nnm-actions">
        <ConfirmAction label="Restore" variant="primary" run={() => restoreNews(id)} />
        <ConfirmAction
          label="Delete permanently"
          variant="danger"
          run={() => purgeNews(id)}
          confirm={{
            title: 'Delete permanently?',
            text: `“${title}” and its history will be removed for good. This cannot be undone.`,
            action: 'Delete permanently',
          }}
        />
      </div>
    )
  }
  return (
    <div className="nnm-actions">
      <Link className="nrd-btn nrd-btn--ghost nrd-btn--sm" href={`/admin/collections/news/${id}`}>
        Edit
      </Link>
      {status === 'pending-review' && (
        <>
          <ConfirmAction
            label="Approve"
            variant="primary"
            run={() => changeNewsStatus(id, 'approve')}
            confirm={{
              title: 'Approve and publish?',
              text: `“${title}” will appear on the public website with its source attribution.`,
              action: 'Approve',
            }}
          />
          <ConfirmAction label="Reject" run={() => changeNewsStatus(id, 'reject')} />
        </>
      )}
      {status === 'published' && <ConfirmAction label="Unpublish" run={() => changeNewsStatus(id, 'unpublish')} />}
      {(status === 'draft' || status === 'unpublished' || status === 'archived') && (
        <ConfirmAction label="Publish" variant="primary" run={() => changeNewsStatus(id, 'publish')} />
      )}
      <ConfirmAction
        label="Delete"
        variant="danger"
        run={() => trashNews(id)}
        confirm={{
          title: 'Delete this news article?',
          text: `“${title}” will immediately disappear from the public NIRNA website and move to Deleted, where it can be restored.`,
          action: 'Delete Article',
        }}
      />
    </div>
  )
}
