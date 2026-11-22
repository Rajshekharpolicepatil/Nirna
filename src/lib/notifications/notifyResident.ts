import type { Payload, PayloadRequest } from 'payload'

import type { NotificationCategory } from '@/collections/notificationCategories'
import type { Locale } from '@/i18n/config'

type Bilingual = Partial<Record<Locale, string | null | undefined>>

/**
 * Send ONE website notification to a resident — the single entry point every module uses
 * (complaints, feedback, meetings…). It respects the resident's choices:
 * - topics they switched off are skipped (emergency alerts are always delivered);
 * - text is stored in their notification language; if it does not exist in that language, the
 *   other language is used and `language` records that, so the page can say so honestly.
 * Returns the notification id, or null when skipped.
 */
export async function notifyResident(
  payload: Payload,
  residentId: number,
  n: {
    category: NotificationCategory
    title: Bilingual
    message?: Bilingual
    /** A path on this site, or one built for the language the notice is written in. */
    link?: string | ((language: Locale) => string)
    dedupeKey?: string
  },
  /** The request to join, so the notice is saved together with the change that caused it. */
  req?: Partial<PayloadRequest>,
): Promise<number | null> {
  const resident = await payload.findByID({ collection: 'residents', id: residentId, depth: 0, overrideAccess: true, req })
  if (resident.accountStatus === 'deleted') return null
  const prefs = (resident.notificationPreferences ?? {}) as Record<string, boolean | null | undefined>
  if (n.category !== 'emergency' && prefs[n.category] === false) return null

  const wanted: Locale = resident.preferredLanguage === 'en' ? 'en' : 'kn'
  const other: Locale = wanted === 'kn' ? 'en' : 'kn'
  const language: Locale = n.title[wanted] ? wanted : other
  const title = n.title[language]
  if (!title) throw new Error('A notification needs a title.')
  // The same notice is never sent twice (e.g. a save retried): the key is unique in the database.
  if (n.dedupeKey) {
    const seen = await payload.count({ collection: 'notifications', where: { dedupeKey: { equals: n.dedupeKey } }, overrideAccess: true, req })
    if (seen.totalDocs) return null
  }
  const link = typeof n.link === 'function' ? n.link(language) : n.link
  const created = await payload.create({
    collection: 'notifications',
    data: {
      title: title.slice(0, 200),
      message: n.message?.[language]?.slice(0, 2000) ?? null,
      category: n.category,
      language,
      link: link ?? null,
      recipientResident: residentId,
      ...(n.dedupeKey && { dedupeKey: n.dedupeKey }),
    },
    overrideAccess: true,
    req,
  })
  return created.id
}
