import type { Payload } from 'payload'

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
  n: { category: NotificationCategory; title: Bilingual; message?: Bilingual; link?: string; dedupeKey?: string },
): Promise<number | null> {
  const resident = await payload.findByID({ collection: 'residents', id: residentId, depth: 0, overrideAccess: true })
  if (resident.accountStatus === 'deleted') return null
  const prefs = (resident.notificationPreferences ?? {}) as Record<string, boolean | null | undefined>
  if (n.category !== 'emergency' && prefs[n.category] === false) return null

  const wanted: Locale = resident.preferredLanguage === 'en' ? 'en' : 'kn'
  const other: Locale = wanted === 'kn' ? 'en' : 'kn'
  const language: Locale = n.title[wanted] ? wanted : other
  const title = n.title[language]
  if (!title) throw new Error('A notification needs a title.')
  const created = await payload.create({
    collection: 'notifications',
    data: {
      title: title.slice(0, 200),
      message: n.message?.[language]?.slice(0, 2000) ?? null,
      category: n.category,
      language,
      link: n.link ?? null,
      recipientResident: residentId,
      ...(n.dedupeKey && { dedupeKey: n.dedupeKey }),
    },
    overrideAccess: true,
  })
  return created.id
}
