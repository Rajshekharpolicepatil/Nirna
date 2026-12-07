import type { Payload, TypedUser } from 'payload'

import { can, scopeWhere } from '@/access/permissions'
import { isStaff, isSuperAdmin } from '@/access/roles'
import { writeAudit } from '@/lib/audit'

import { contentEntry, type ContentSlug, isContentSlug } from './registry'

/**
 * "Submit for review" (staff without Publish) and "Request changes" (Super Admin) on website content
 * (User Management spec §4). Both only change the review state of the latest DRAFT: the live page
 * stays exactly as it is. Plain server code: the callers (actions/contentReview.ts) find out who is
 * asking from the session; everything else is checked here.
 */
export type ReviewResult = { ok: boolean; message: string }

const validId = (id: unknown): id is number => Number.isInteger(id) && (id as number) > 0

const titleOf = (slug: ContentSlug, doc: Record<string, unknown>) => {
  const value = doc[contentEntry(slug)!.titleField]
  return typeof value === 'string' && value ? value : `#${doc.id}`
}

/** Notices in the admin (never email). A failed notice never undoes the review step. */
async function notify(payload: Payload, recipients: number[], title: string, message: string, link: string) {
  for (const recipientUser of recipients) {
    await payload
      .create({
        collection: 'notifications',
        data: { title: title.slice(0, 200), message: message.slice(0, 2000), category: 'content', language: 'en', link, recipientUser },
        overrideAccess: true,
        depth: 0,
      })
      .catch((err) => payload.logger.error({ err }, 'Content review notice could not be created'))
  }
}

export async function submitForReview(payload: Payload, user: TypedUser | null, collection: string, id: number): Promise<ReviewResult> {
  if (!user || !isStaff(user)) return { ok: false, message: 'Only Panchayat Staff submit content for review.' }
  if (!isContentSlug(collection) || !validId(id)) return { ok: false, message: 'Unknown record.' }
  const { module } = contentEntry(collection)!
  if (!can(user, module, 'edit') && !can(user, module, 'create')) return { ok: false, message: 'You cannot work on this record.' }
  try {
    // Readable by this person, and within the records they may change.
    const doc = (await payload.findByID({ collection, id, draft: true, depth: 0, overrideAccess: false, user })) as unknown as Record<string, unknown>
    const scope = scopeWhere(user, module, 'modify')
    const inScope =
      scope === true ||
      (scope !== false &&
        (await payload.count({ collection, where: { and: [{ id: { equals: id } }, scope] }, overrideAccess: true })).totalDocs > 0)
    if (!inScope) return { ok: false, message: 'You cannot work on this record.' }
    if (doc.reviewStatus === 'pending') return { ok: false, message: 'This is already waiting for review.' }
    await payload.update({
      collection,
      id,
      draft: true,
      data: { reviewStatus: 'pending', reviewRequestNote: null, reviewSubmittedBy: user.id, reviewSubmittedAt: new Date().toISOString() } as never,
      // Access was checked above as this person; the review fields are server-only.
      overrideAccess: true,
      user,
    })
    const title = titleOf(collection, doc)
    await writeAudit(payload, { user } as never, { action: 'content.submitted', module, targetCollection: collection, recordId: id, recordTitle: title })
    const admins = await payload.find({
      collection: 'users',
      where: { and: [{ role: { equals: 'super-admin' } }, { accountStatus: { equals: 'active' } }] },
      depth: 0,
      limit: 50,
      overrideAccess: true,
    })
    await notify(
      payload,
      admins.docs.map((a) => a.id),
      `Waiting for review: ${title}`,
      `${user.name ?? user.email} submitted “${title}” for review. The live page has not changed.`,
      `/admin/collections/${collection}/${id}`,
    )
    return { ok: true, message: 'Submitted for review. The live page stays as it is until the Super Admin publishes your changes.' }
  } catch {
    return { ok: false, message: 'This could not be submitted. Save your draft and try again.' }
  }
}

export async function requestChanges(payload: Payload, user: TypedUser | null, collection: string, id: number, note: string): Promise<ReviewResult> {
  if (!user || !isSuperAdmin(user)) return { ok: false, message: 'Only the Super Admin can request changes.' }
  if (!isContentSlug(collection) || !validId(id)) return { ok: false, message: 'Unknown record.' }
  const text = (note ?? '').trim().slice(0, 1000)
  if (!text) return { ok: false, message: 'Say what needs to change.' }
  try {
    const doc = (await payload.findByID({ collection, id, draft: true, depth: 0, overrideAccess: false, user })) as unknown as Record<string, unknown>
    if (doc.reviewStatus !== 'pending') return { ok: false, message: 'Only content waiting for review can be sent back.' }
    await payload.update({
      collection,
      id,
      draft: true,
      data: { reviewStatus: 'changes-requested', reviewRequestNote: text } as never,
      overrideAccess: true,
      user,
    })
    const title = titleOf(collection, doc)
    const { module } = contentEntry(collection)!
    await writeAudit(payload, { user } as never, {
      action: 'content.changes_requested',
      module,
      targetCollection: collection,
      recordId: id,
      recordTitle: title,
      details: { note: text },
    })
    const submitter =
      typeof doc.reviewSubmittedBy === 'object' && doc.reviewSubmittedBy
        ? (doc.reviewSubmittedBy as { id: number }).id
        : (doc.reviewSubmittedBy as number | undefined)
    if (submitter) await notify(payload, [submitter], `Changes requested: ${title}`, text, `/admin/collections/${collection}/${id}`)
    return { ok: true, message: 'Sent back with your note. The live page has not changed.' }
  } catch {
    return { ok: false, message: 'The request could not be saved.' }
  }
}
