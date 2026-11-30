import type { Payload, PayloadRequest } from 'payload'

import type { Locale } from '@/i18n/config'
import { writeAudit } from '@/lib/audit'
import { announcementPath, topicFor } from '@/lib/development/announcements'
import { notifyResident } from '@/lib/notifications/notifyResident'

/**
 * Resident notices for announcements (Stage 3.5, decisions D11 and D12). Each announcement tells
 * every active resident ONCE, when it first goes live: at once when published, or — for one
 * scheduled for later — on the first page visit after its time (no paid scheduler; the public
 * "live announcements" request triggers it). Residents' topic choices apply; emergency alerts are
 * always delivered. A per-resident key stops any second notice, even if two requests race.
 */
export async function sendAnnouncementNotices(payload: Payload, id: number, req?: Partial<PayloadRequest>) {
  const a = (await payload.findByID({ collection: 'announcements', id, locale: 'all', depth: 0, overrideAccess: true, req })) as unknown as {
    title?: Partial<Record<Locale, string>>
    summary?: Partial<Record<Locale, string>>
    slug: string
    category: string
  }
  const residents = await payload.find({
    collection: 'residents',
    where: { accountStatus: { equals: 'active' } },
    select: { accountStatus: true },
    depth: 0,
    pagination: false,
    overrideAccess: true,
    req,
  })
  let sent = 0
  for (const r of residents.docs) {
    try {
      const n = await notifyResident(
        payload,
        r.id,
        {
          category: topicFor(a.category),
          title: { kn: a.title?.kn, en: a.title?.en },
          message: { kn: a.summary?.kn, en: a.summary?.en },
          link: (language) => announcementPath(language, a.slug),
          dedupeKey: `announcement:${id}:${r.id}`,
        },
        req,
      )
      if (n) sent++
    } catch {
      // Already sent by a request running at the same moment (the key is unique).
    }
  }
  await writeAudit(
    payload,
    req,
    { action: 'announcement.notices_sent', module: 'announcements', targetCollection: 'announcements', recordId: id, recordTitle: a.title?.en || a.title?.kn || `#${id}`, details: { residentsNotified: sent, topic: topicFor(a.category) } },
    { sameTransaction: Boolean(req?.transactionID) },
  )
  return sent
}

let lastRun = 0
/**
 * Announcements scheduled for a moment that has now passed, whose notices have not gone out yet:
 * claim each (record the time) and send. At most once a minute per server instance.
 */
export async function deliverDueAnnouncements(payload: Payload, now = new Date()) {
  if (Date.now() - lastRun < 60_000) return 0
  lastRun = Date.now()
  const due = await payload.find({
    collection: 'announcements',
    where: {
      and: [
        { _status: { equals: 'published' } },
        { liveFrom: { less_than_equal: now.toISOString() } },
        { noticesSentAt: { exists: false } },
        { or: [{ expiresAt: { exists: false } }, { expiresAt: { greater_than: now.toISOString() } }] },
      ],
    },
    select: { title: true },
    depth: 0,
    limit: 5,
    overrideAccess: true,
  })
  let count = 0
  for (const a of due.docs) {
    // Claim first, so a second request does not start the same sending.
    await payload.db.updateOne({ collection: 'announcements', id: a.id, data: { noticesSentAt: now.toISOString() } })
    count += await sendAnnouncementNotices(payload, a.id)
  }
  return count
}

/** For tests: allow the next call to run at once. */
export const resetDeliveryThrottle = () => {
  lastRun = 0
}
