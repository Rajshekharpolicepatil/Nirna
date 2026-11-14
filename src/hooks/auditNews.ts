import type { CollectionAfterChangeHook, CollectionAfterDeleteHook, PayloadRequest } from 'payload'

import type { AuditAction } from '@/collections/AuditLog'

/**
 * Audit trail for News and News Sources (requirements §12). Entries are append-only (the
 * Audit Log collection refuses API writes); they are written here by the server. A failure to
 * write an audit entry never blocks the change itself.
 *
 * The automatic sync records its own imports ("external article imported"), so it passes
 * `context.skipAudit` to avoid a second, generic entry.
 */

const EXTERNAL = new Set(['external_api', 'official_rss'])

type Actor = { actorType: 'user' | 'system'; actor?: number; actorLabel: string }

const actorOf = (req: PayloadRequest): Actor => {
  const u = req.user as { id?: number; name?: string; email?: string } | null | undefined
  return u?.id
    ? { actorType: 'user', actor: u.id, actorLabel: u.name || u.email || `User ${u.id}` }
    : { actorType: 'system', actorLabel: 'Automatic sync / server' }
}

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
      where: { articleId: { equals: doc.id } },
      sort: '-createdAt',
      limit: 50,
      depth: 0,
      overrideAccess: true,
    })
    .catch(() => null)
  return earlier?.docs.map((e) => e.articleTitle).find((t) => t && !t.startsWith('#')) || title
}

async function write(
  req: PayloadRequest,
  entry: { action: AuditAction; articleId?: number; articleTitle?: string; source?: number; result?: string },
  { sameTransaction = false } = {},
) {
  try {
    // Article entries are written OUTSIDE the article's database transaction: Payload rolls back
    // the whole transaction when a create fails, so a failed audit write would silently undo
    // the editor's change. On its own connection a failure costs only the entry (articleId is a
    // plain number, so nothing there waits on the uncommitted article). Trade-off: if the change
    // itself is later rolled back, its entry remains.
    // Source entries link to the source row being saved, which another connection could not see
    // (or would wait on forever), so they stay in the same transaction.
    await req.payload.create({
      collection: 'audit-log',
      data: { ...actorOf(req), ...entry, articleTitle: entry.articleTitle?.slice(0, 200), result: entry.result?.slice(0, 500) },
      overrideAccess: true,
      ...(sameTransaction && { req }),
    })
  } catch (err) {
    req.payload.logger.warn({ err }, 'Audit entry could not be written')
  }
}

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

export const auditNewsChange: CollectionAfterChangeHook = async ({ doc, previousDoc, operation, req }) => {
  if (req.context?.skipAudit) return doc
  for (const action of newsAuditAction(operation, doc, operation === 'update' ? previousDoc : null)) {
    await write(req, {
      action,
      articleId: doc.id,
      articleTitle: await resolveTitle(req, doc),
      source: typeof doc.externalSource === 'object' ? doc.externalSource?.id : (doc.externalSource ?? undefined),
      result: `status: ${doc.status}`,
    })
  }
  return doc
}

export const auditNewsDelete: CollectionAfterDeleteHook = async ({ doc, req }) => {
  if (req.context?.skipAudit) return doc
  await write(req, {
    action: 'article.purged',
    articleId: doc.id,
    articleTitle: await resolveTitle(req, doc),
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
      { action: now ? 'source.enabled' : 'source.disabled', source: doc.id, result: doc.name },
      { sameTransaction: true },
    )
  }
  return doc
}
