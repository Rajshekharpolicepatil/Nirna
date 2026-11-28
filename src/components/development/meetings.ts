import 'server-only'

import { cache } from 'react'
import type { Where } from 'payload'

import { getPayloadClient } from '@/auth/residentSession'
import type { Locale } from '@/i18n/config'
import { MEETING_TYPES } from '@/lib/development/meetings'
import { projectReference } from '@/lib/development/projects'
import type { MeetingText } from '@/payload-types'

/**
 * Data for the public Gram Sabha pages (Phase 3, Stage 3.4). Every query runs with PUBLIC access:
 * only published meetings, approved minutes, public papers and the resolutions of approved minutes
 * can ever be returned — never a draft or an internal field.
 */
const PUBLIC = { overrideAccess: false, user: null, fallbackLocale: false } as const
export const PAST_PER_PAGE = 10
const TYPE_VALUES = new Set<string>(MEETING_TYPES.map((t) => t.value))
const LIST_FIELDS = { title: true, slug: true, type: true, status: true, startsAt: true, venue: true, ward: true } as const

export const meetingTexts = cache(async (locale: Locale): Promise<MeetingText> => {
  const payload = await getPayloadClient()
  return payload.findGlobal({ slug: 'meeting-texts', locale, fallbackLocale: locale === 'kn' ? 'en' : 'kn', depth: 0 })
})

export type MeetingFilters = { type?: string; page: number }

export function cleanMeetingFilters(input: Record<string, string | string[] | undefined>): MeetingFilters {
  const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v.trim() : undefined)
  const type = one(input.type)
  const page = Number(one(input.page) ?? '1')
  return { type: type && TYPE_VALUES.has(type) ? type : undefined, page: Number.isInteger(page) && page >= 1 && page <= 1000 ? page : 1 }
}

/** Midnight (India) today, as the line between upcoming and past. */
function todayStart() {
  const now = new Date(Date.now() + 5.5 * 3600_000) // India time
  now.setUTCHours(0, 0, 0, 0)
  return new Date(now.getTime() - 5.5 * 3600_000).toISOString()
}

export async function upcomingMeetings(locale: Locale, f: MeetingFilters) {
  const payload = await getPayloadClient()
  const and: Where[] = [{ status: { in: ['scheduled', 'postponed'] } }, { startsAt: { greater_than_equal: todayStart() } }]
  if (f.type) and.push({ type: { equals: f.type } })
  const found = await payload.find({ collection: 'meetings', where: { and }, sort: 'startsAt', limit: 30, depth: 0, locale, select: LIST_FIELDS, ...PUBLIC })
  return found.docs
}

export async function pastMeetings(locale: Locale, f: MeetingFilters) {
  const payload = await getPayloadClient()
  const and: Where[] = [{ or: [{ status: { in: ['held', 'cancelled'] } }, { startsAt: { less_than: todayStart() } }] }]
  if (f.type) and.push({ type: { equals: f.type } })
  return payload.find({ collection: 'meetings', where: { and }, sort: '-startsAt', page: f.page, limit: PAST_PER_PAGE, depth: 0, locale, select: LIST_FIELDS, ...PUBLIC })
}

/** One published meeting by its address, with its public papers and (approved) resolutions; or null. */
export async function getMeeting(slug: string, locale: Locale) {
  if (!/^[a-z0-9-]{1,120}$/.test(slug)) return null
  const payload = await getPayloadClient()
  const found = await payload.find({ collection: 'meetings', where: { slug: { equals: slug } }, limit: 1, depth: 0, locale, ...PUBLIC })
  const meeting = found.docs[0]
  if (!meeting) return null
  const [documents, resolutions] = await Promise.all([
    payload.find({ collection: 'documents', where: { meeting: { equals: meeting.id } }, sort: 'createdAt', limit: 50, depth: 0, locale, select: { title: true, url: true, kind: true }, ...PUBLIC }),
    payload.find({
      collection: 'meeting-resolutions',
      where: { meeting: { equals: meeting.id } },
      sort: 'number',
      limit: 100,
      depth: 1,
      locale,
      populate: { 'development-projects': { title: true, createdAt: true } },
      ...PUBLIC,
    }),
  ])
  return {
    meeting,
    documents: documents.docs,
    resolutions: resolutions.docs.map((r) => ({
      ...r,
      // Published projects only (public access returns nothing else as a full record).
      projects: ((r.relatedProjects ?? []) as unknown[])
        .filter((p): p is { id: number; title: string; createdAt: string } => typeof p === 'object' && p !== null && 'title' in p)
        .map((p) => ({ title: p.title, reference: projectReference(p.id, p.createdAt) })),
    })),
  }
}

/** The public resolutions that name one project, newest meeting first (for the project page). */
export async function resolutionsForProject(projectId: number, locale: Locale) {
  const payload = await getPayloadClient()
  const found = await payload.find({
    collection: 'meeting-resolutions',
    where: { relatedProjects: { contains: projectId } },
    limit: 20,
    depth: 1,
    locale,
    select: { title: true, number: true, decision: true, meeting: true },
    populate: { meetings: { title: true, slug: true, startsAt: true } },
    ...PUBLIC,
  })
  return found.docs
    .map((r) => ({ ...r, meeting: typeof r.meeting === 'object' && r.meeting ? r.meeting : null }))
    .filter((r) => r.meeting)
    .sort((a, b) => String(b.meeting!.startsAt).localeCompare(String(a.meeting!.startsAt)))
}
