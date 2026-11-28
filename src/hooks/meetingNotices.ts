import type { CollectionAfterChangeHook, PayloadRequest } from 'payload'

import { fill } from '@/email/layout'
import type { Locale } from '@/i18n/config'
import { formatMeetingTime, meetingPath } from '@/lib/development/meetings'
import { notifyResident } from '@/lib/notifications/notifyResident'
import { meetingTextsEn } from '@/seed/meetingTexts'

type Group = Record<string, string | null | undefined>
type Event = 'scheduled' | 'postponed' | 'cancelled'

/** What a published notice says: the status and the date ("postponed:2026-12-15T05:00:00.000Z"). */
export const noticeKeyOf = (status: unknown, startsAt: unknown) =>
  (status === 'scheduled' || status === 'postponed' || status === 'cancelled') && startsAt ? `${status}:${new Date(startsAt as string).toISOString()}` : null

/**
 * Resident notices for meetings (Stage 3.4): when a meeting's notice is PUBLISHED, and when a
 * published meeting is postponed, rescheduled or cancelled, every active resident gets one website
 * notice (topic "Gram Sabha / meeting" — residents who switched it off get none). Each notice is
 * sent once: the key names the meeting, the event and the date, so a new date sends a new notice.
 * Drafts never notify anyone.
 */
export const notifyMeetingResidents: CollectionAfterChangeHook = async ({ doc, req }) => {
  if (doc._status !== 'published' || req.context?.savingDraft) return doc
  // Set by the meeting rules only when this publish changes the status or the date.
  const key = noticeKeyOf(doc.status, doc.startsAt)
  if (!key || req.context?.meetingNoticeFor !== key) return doc
  req.context.meetingNoticeFor = undefined
  const event = doc.status as Event
  // A past meeting that was never announced is history, not news.
  if (event === 'scheduled' && new Date(doc.startsAt) < new Date(Date.now() - 24 * 3600_000)) return doc
  await sendMeetingNotices(req, doc.id, event)
  return doc
}

async function sendMeetingNotices(req: PayloadRequest, meetingId: number, event: Event) {
  const payload = req.payload
  // Both languages of the meeting (the saved document carries only the language being edited).
  const all = (await payload.findByID({ collection: 'meetings', id: meetingId, locale: 'all', depth: 0, overrideAccess: true, req })) as unknown as {
    title?: Partial<Record<Locale, string>>
    venue?: Partial<Record<Locale, string>>
    statusNote?: Partial<Record<Locale, string>>
    slug: string
    startsAt: string
  }
  const wording = async (locale: Locale) =>
    ((await payload.findGlobal({ slug: 'meeting-texts', locale, fallbackLocale: false, depth: 0 }).catch(() => null)) as { notices?: Group } | null)?.notices ?? {}
  const [kn, en] = await Promise.all([wording('kn'), wording('en')])
  const build = (w: Group, locale: Locale, fallback: boolean) => {
    const template = w[event] || (fallback ? meetingTextsEn.notices![event] : '')
    const title = all.title?.[locale]
    if (!template || !title) return undefined
    return fill(template, { meeting: title, date: formatMeetingTime(all.startsAt, locale), venue: all.venue?.[locale] ?? '' })
  }
  const message = (w: Group, locale: Locale, fallback: boolean) =>
    (event !== 'scheduled' && all.statusNote?.[locale]) || w.message || (fallback ? meetingTextsEn.notices!.message : undefined)
  const title = { kn: build(kn, 'kn', false), en: build(en, 'en', true) }
  const text = { kn: message(kn, 'kn', false), en: message(en, 'en', true) }
  if (!title.kn && !title.en) return

  const residents = await payload.find({
    collection: 'residents',
    where: { accountStatus: { equals: 'active' } },
    select: { accountStatus: true },
    depth: 0,
    pagination: false,
    overrideAccess: true,
    req,
  })
  const day = all.startsAt.slice(0, 16)
  for (const r of residents.docs) {
    await notifyResident(
      payload,
      r.id,
      {
        category: 'meeting',
        title,
        message: text,
        link: (language) => meetingPath(language, all.slug),
        dedupeKey: `meeting:${meetingId}:${event}:${day}:${r.id}`,
      },
      req,
    )
  }
}
