import type { CollectionSlug, Payload, Where } from 'payload'

import { CONTENT_COLLECTIONS } from '@/lib/content/registry'

/**
 * Content expiry (owner's decision, December 2026), run by the daily 6 AM job (api/news-sync):
 *
 * 1. Expired content moves to the Trash (restorable by the Super Admin): Village Updates and
 *    Events once their optional "Expires on" date and time has passed, Announcements once their
 *    "Expires" time has. Empty = never. (The public stops seeing them at that moment already —
 *    access rules / the live list; this run tidies them into the Trash.)
 * 2. Anything in the Trash of a content collection for TRASH_DAYS days is deleted for good, with
 *    its saved versions. That frees database space (the free Neon plan is small).
 *
 * Photos are never deleted here: one photo can be used in several places (Media library).
 * Every move and deletion goes through the collections' own hooks, so it is written to the audit
 * log and the website is refreshed.
 */
export const TRASH_DAYS = 30

type Doc = { id: number | string }

const expired = (now: Date): Where => ({ expiresAt: { less_than_equal: now.toISOString() } })
const EXPIRING: CollectionSlug[] = ['news', 'events', 'announcements']

export type ExpiryResult = { trashed: Record<string, number>; deleted: Record<string, number>; failed: number }

export async function runContentExpiry(payload: Payload, now: Date = new Date()): Promise<ExpiryResult> {
  const result: ExpiryResult = { trashed: {}, deleted: {}, failed: 0 }
  const context = { contentExpiry: true }

  // 1. Expired → Trash (records already in the Trash are left out by Payload).
  for (const slug of EXPIRING) {
    const found = await payload.find({ collection: slug, where: expired(now), depth: 0, limit: 500, pagination: false, overrideAccess: true })
    for (const doc of found.docs as Doc[]) {
      try {
        await payload.update({ collection: slug, id: doc.id, data: { deletedAt: now.toISOString() }, depth: 0, overrideAccess: true, context })
        result.trashed[slug] = (result.trashed[slug] ?? 0) + 1
      } catch (err) {
        result.failed++
        payload.logger.error({ err }, `Content expiry: could not move ${slug} #${doc.id} to the Trash`)
      }
    }
  }

  // 2. In the Trash for TRASH_DAYS days → deleted for good.
  const cutoff = new Date(now.getTime() - TRASH_DAYS * 24 * 60 * 60 * 1000).toISOString()
  for (const { slug } of CONTENT_COLLECTIONS) {
    const old = await payload.find({ collection: slug, where: { deletedAt: { less_than_equal: cutoff } }, trash: true, depth: 0, limit: 500, pagination: false, overrideAccess: true })
    for (const doc of old.docs as Doc[]) {
      try {
        await payload.delete({ collection: slug, id: doc.id, trash: true, overrideAccess: true, context })
        result.deleted[slug] = (result.deleted[slug] ?? 0) + 1
      } catch (err) {
        result.failed++
        payload.logger.error({ err }, `Content expiry: could not delete ${slug} #${doc.id} from the Trash`)
      }
    }
  }
  return result
}
