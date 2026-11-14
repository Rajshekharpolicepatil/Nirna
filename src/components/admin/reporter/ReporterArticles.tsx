'use client'

import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useEffect, useRef, useState, useTransition } from 'react'

import { moveArticleToTrash } from '@/actions/news'

import type { DashboardArticle } from './data'

type Tab = 'all' | 'drafts' | 'published' | 'deleted'

const STATUS_LABEL: Record<string, string> = {
  draft: 'Draft',
  published: 'Published',
  unpublished: 'Unpublished',
  deleted: 'Deleted',
  'pending-review': 'Pending review',
  archived: 'Archived',
}

const formatDate = (iso?: string) =>
  iso
    ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' }).format(new Date(iso))
    : '—'

/** Tabs of the reporter's own articles, with Edit and a confirmed Delete (moves to the Trash). */
export function ReporterArticles({
  articles,
  deleted,
}: {
  articles: DashboardArticle[]
  deleted: DashboardArticle[]
}) {
  const [tab, setTab] = useState<Tab>('all')
  const [confirming, setConfirming] = useState<DashboardArticle | null>(null)
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const [pending, startTransition] = useTransition()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const router = useRouter()

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (confirming && !dialog.open) dialog.showModal()
    if (!confirming && dialog.open) dialog.close()
  }, [confirming])

  const lists: Record<Tab, DashboardArticle[]> = {
    all: articles,
    drafts: articles.filter((a) => a.status === 'draft'),
    published: articles.filter((a) => a.status === 'published'),
    deleted,
  }
  const tabs: [Tab, string][] = [
    ['all', 'My News Articles'],
    ['drafts', 'My Drafts'],
    ['published', 'My Published News'],
    ['deleted', 'Deleted Items'],
  ]
  const shown = lists[tab]

  const confirmDelete = () => {
    if (!confirming) return
    const target = confirming
    startTransition(async () => {
      const result = await moveArticleToTrash(target.id)
      setConfirming(null)
      if (result.ok) {
        setNotice({ kind: 'ok', text: `“${target.title}” was deleted and removed from the website.` })
        router.refresh()
      } else {
        setNotice({ kind: 'error', text: result.message })
      }
    })
  }

  return (
    <section className="nrd-articles" aria-label="My articles">
      <div className="nrd-tabs" role="tablist" aria-label="Article lists">
        {tabs.map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            id={`nrd-tab-${key}`}
            aria-selected={tab === key}
            aria-controls="nrd-panel"
            className="nrd-tab"
            onClick={() => setTab(key)}
          >
            {label} <span className="nrd-tab__count">{lists[key].length}</span>
          </button>
        ))}
      </div>

      {notice && (
        <p role={notice.kind === 'ok' ? 'status' : 'alert'} className={`nrd-notice nrd-notice--${notice.kind}`}>
          {notice.text}
        </p>
      )}

      <div id="nrd-panel" role="tabpanel" aria-labelledby={`nrd-tab-${tab}`}>
        {shown.length === 0 ? (
          <p className="nrd-empty">
            {tab === 'deleted' ? 'No deleted articles.' : 'No articles here yet.'}
          </p>
        ) : (
          <ul className="nrd-grid">
            {shown.map((a) => (
              <li key={a.id} className="nrd-card">
                <div className={`nrd-card__image${a.image ? '' : ' nrd-card__image--empty'}`}>
                  {a.image ? (
                    // eslint-disable-next-line @next/next/no-img-element -- admin thumbnail from the Media Library
                    <img src={a.image.src} alt={a.image.alt} loading="lazy" />
                  ) : (
                    <span aria-hidden>📰</span>
                  )}
                </div>
                <div className="nrd-card__body">
                  <span className={`nrd-badge nrd-badge--${a.status}`}>{STATUS_LABEL[a.status] ?? a.status}</span>
                  <h3 className="nrd-card__title">{a.title}</h3>
                  <p className="nrd-card__meta">
                    {a.category} · {a.location} · {formatDate(a.date)}
                  </p>
                  {!a.deleted && (
                    <div className="nrd-card__actions">
                      <Link className="nrd-btn nrd-btn--ghost" href={`/admin/collections/news/${a.id}`}>
                        Edit
                      </Link>
                      <button type="button" className="nrd-btn nrd-btn--danger" onClick={() => setConfirming(a)}>
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <dialog
        ref={dialogRef}
        className="nrd-dialog"
        aria-labelledby="nrd-dialog-title"
        aria-describedby="nrd-dialog-text"
        onClose={() => setConfirming(null)}
      >
        <h2 id="nrd-dialog-title">Delete this news article?</h2>
        <p id="nrd-dialog-text">
          Are you sure you want to delete “{confirming?.title}”? It will immediately disappear from the
          public NIRNA website and move to deleted items.
        </p>
        <div className="nrd-dialog__actions">
          <button type="button" className="nrd-btn nrd-btn--ghost" onClick={() => setConfirming(null)} autoFocus>
            Cancel
          </button>
          <button type="button" className="nrd-btn nrd-btn--danger" onClick={confirmDelete} disabled={pending}>
            {pending ? 'Deleting…' : 'Delete Article'}
          </button>
        </div>
      </dialog>
    </section>
  )
}
