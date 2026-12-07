import type { Payload, PayloadRequest } from 'payload'

/**
 * The saved views (Payload query presets) of Content Management (spec §4): Pending Review,
 * Drafts, Changes Requested, Published, plus the Trash. Added only while that list has none, so a
 * view the Super Admin deletes stays deleted. Used by the milestone migration and the seed.
 */
const COLUMNS = ['title', 'contentType', 'state', 'isLive', 'submittedBy', 'lastChangedAt']

export const CONTENT_VIEWS = [
  { title: 'Pending review', state: 'pending', columns: ['title', 'contentType', 'isLive', 'submittedBy', 'lastChangedAt'] },
  { title: 'Drafts', state: 'draft', columns: ['title', 'contentType', 'isLive', 'lastChangedBy', 'lastChangedAt'] },
  { title: 'Changes requested', state: 'changes-requested', columns: ['title', 'contentType', 'reviewNote', 'submittedBy', 'lastChangedAt'] },
  { title: 'Published', state: 'published', columns: COLUMNS },
  { title: 'In the Trash', state: 'trashed', columns: ['title', 'contentType', 'lastChangedBy', 'lastChangedAt'] },
] as const

export async function ensureContentViews(payload: Payload, req?: Partial<PayloadRequest>): Promise<number> {
  const existing = await payload.count({
    collection: 'payload-query-presets',
    where: { relatedCollection: { equals: 'content-index' } },
    overrideAccess: true,
    req,
  })
  if (existing.totalDocs > 0) return 0
  const everyone = { constraint: 'everyone' as const }
  for (const view of CONTENT_VIEWS) {
    await payload.create({
      collection: 'payload-query-presets',
      data: {
        title: view.title,
        relatedCollection: 'content-index',
        isShared: true,
        access: { read: everyone, update: everyone, delete: everyone },
        where: { or: [{ and: [{ state: { equals: view.state } }] }] },
        columns: view.columns.map((accessor) => ({ accessor, active: true })),
      } as never,
      overrideAccess: true,
      req,
    })
  }
  return CONTENT_VIEWS.length
}
