import type { CollectionAfterChangeHook, CollectionAfterDeleteHook, PayloadRequest } from 'payload'

import type { AuditAction } from '@/collections/AuditLog'
import { type AuditEntry, diff, writeAudit } from '@/lib/audit'

/**
 * Audit trail for News and News Sources (requirements §12). Entries are append-only (the
 * Audit Log collection refuses API writes); they are written here by the server. A failure to
 * write an audit entry never blocks the change itself.
 *
 * The automatic sync records its own imports ("external article imported"), so it passes
 * `context.skipAudit` to avoid a second, generic entry.
 */

const EXTERNAL = new Set(['external_api', 'official_rss'])

const titleOf = (doc: { title?: unknown; id?: number }) =>
  (typeof doc.title === 'string' && doc.title) ||
  (doc.title && typeof doc.title === 'object' ? Object.values(doc.title as Record<string, string>).find(Boolean) : '') ||
  `#${doc.id}`

/**
 * The headline for an entry. A document read in the default language may have no headline
 * there (e.g. an English-only article); then reuse the title recorded earlier in its history.
 */
async function resolveTitle(req: PayloadRequest, doc: { title?: unknown; id?: number }) {
  const title = titleOf(doc)
  if (!title.startsWith('#') || !doc.id) return title
  const earlier = await req.payload
    .find({
      collection: 'audit-log',
      where: { and: [{ targetCollection: { equals: 'news' } }, { recordId: { equals: doc.id } }] },
      sort: '-createdAt',
      limit: 50,
      depth: 0,
      overrideAccess: true,
    })
    .catch(() => null)
  return earlier?.docs.map((e) => e.recordTitle).find((t) => t && !t.startsWith('#')) || title
}

/** News entries never block the editor's save (written outside the article's transaction). */
const write = (
  req: PayloadRequest,
  entry: { action: AuditAction; recordId?: number; recordTitle?: string; source?: number; result?: string; changes?: AuditEntry['changes'] },
  { sameTransaction = false } = {},
) => writeAudit(req.payload, req, { module: 'news', targetCollection: entry.recordId ? 'news' : undefined, ...entry }, { sameTransaction })

/** Which audit action a News change represents. */
export function newsAuditAction(
  operation: 'create' | 'update',
  doc: { status?: string; newsOrigin?: string; deletedAt?: string | null },
  previous?: { status?: string; deletedAt?: string | null } | null,
): AuditAction[] {
  if (operation === 'create') {
    return doc.status === 'published' ? ['article.created', 'article.published'] : ['article.created']
  }
  const was = previous?.status
  const now = doc.status
  if (!previous?.deletedAt && doc.deletedAt) return ['article.deleted']
  if (previous?.deletedAt && !doc.deletedAt) return ['article.restored']
  if (was !== now) {
    const external = EXTERNAL.has(doc.newsOrigin ?? '')
    if (external && was === 'pending-review' && now === 'published') return ['external.approved']
    if (external && was === 'pending-review' && (now === 'archived' || now === 'unpublished')) return ['external.rejected']
    if (now === 'published') return ['article.published']
    if (was === 'published') return ['article.unpublished']
  }
  return ['article.edited']
}

/** Article fields worth recording when they change. */
const NEWS_TRACKED = [
  'title', 'summary', 'status', 'category', 'coverageLocation', 'featured', 'showAsAnnouncement',
  'author', 'assignedTo', 'slug', 'publishedAt', 'deletedAt',
] as const

export const auditNewsChange: CollectionAfterChangeHook = async ({ doc, previousDoc, operation, req }) => {
  if (req.context?.skipAudit) return doc
  for (const action of newsAuditAction(operation, doc, operation === 'update' ? previousDoc : null)) {
    await write(req, {
      action,
      recordId: doc.id,
      recordTitle: await resolveTitle(req, doc),
      source: typeof doc.externalSource === 'object' ? doc.externalSource?.id : (doc.externalSource ?? undefined),
      result: `status: ${doc.status}`,
      changes: operation === 'update' ? diff(previousDoc, doc, NEWS_TRACKED) : null,
    })
  }
  return doc
}

export const auditNewsDelete: CollectionAfterDeleteHook = async ({ doc, req }) => {
  if (req.context?.skipAudit) return doc
  await write(req, {
    action: 'article.purged',
    recordId: doc.id,
    recordTitle: await resolveTitle(req, doc),
    result: 'permanently deleted',
  })
  return doc
}

export const auditSourceChange: CollectionAfterChangeHook = async ({ doc, previousDoc, operation, req }) => {
  if (req.context?.skipAudit) return doc
  const was = operation === 'update' ? Boolean(previousDoc?.enabled) : false
  const now = Boolean(doc.enabled)
  if (was !== now) {
    await write(
      req,
      { action: now ? 'source.enabled' : 'source.disabled', source: doc.id, result: doc.name, recordTitle: doc.name },
      { sameTransaction: true },
    )
  }
  return doc
}
