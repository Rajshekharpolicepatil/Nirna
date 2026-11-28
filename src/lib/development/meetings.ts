import { type Locale, localeTags } from '@/i18n/config'

/**
 * Gram Sabha and Panchayat meetings (Phase 3, Stage 3.4): kinds of meeting, statuses and the moves
 * allowed between them, resolution decisions and public addresses. Labels here are only for the
 * admin's select fields; the website's wording comes from the CMS (Meeting Texts).
 *
 * Decisions: attendance as counts and quorum only, never names (D8); minutes approved by staff with
 * Meetings → Publish (D9); department scope allowed (D13); public address /gram-sabha (D15).
 */
export const MEETING_TYPES = [
  { value: 'gram_sabha', label: 'Gram Sabha' },
  { value: 'ward_sabha', label: 'Ward Sabha' },
  { value: 'panchayat_general', label: 'Panchayat general meeting' },
  { value: 'special', label: 'Special meeting' },
] as const
export type MeetingType = (typeof MEETING_TYPES)[number]['value']

export const MEETING_STATUSES = [
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'held', label: 'Held' },
  { value: 'postponed', label: 'Postponed' },
  { value: 'cancelled', label: 'Cancelled' },
] as const
export type MeetingStatus = (typeof MEETING_STATUSES)[number]['value']

/** Allowed next statuses. Held and Cancelled are final; a postponed meeting is rescheduled. */
export const MEETING_TRANSITIONS: Record<MeetingStatus, readonly MeetingStatus[]> = {
  scheduled: ['held', 'postponed', 'cancelled'],
  postponed: ['scheduled', 'cancelled'],
  held: [],
  cancelled: [],
}
export const canMoveMeeting = (from: MeetingStatus, to: MeetingStatus) => from === to || MEETING_TRANSITIONS[from].includes(to)

export const MINUTES_STATUSES = [
  { value: 'none', label: 'Not written yet' },
  { value: 'draft', label: 'Draft (internal)' },
  { value: 'approved', label: 'Approved (public)' },
] as const
export type MinutesStatus = (typeof MINUTES_STATUSES)[number]['value']

export const RESOLUTION_DECISIONS = [
  { value: 'passed', label: 'Passed' },
  { value: 'rejected', label: 'Not passed' },
  { value: 'deferred', label: 'Deferred' },
] as const
export type ResolutionDecision = (typeof RESOLUTION_DECISIONS)[number]['value']

/** Upcoming = scheduled or postponed and not yet past; everything else is history. */
export const isUpcoming = (m: { status?: string | null; startsAt?: string | null }, now = new Date()) =>
  (m.status === 'scheduled' || m.status === 'postponed') && Boolean(m.startsAt) && new Date(m.startsAt!) >= startOfDay(now)

function startOfDay(d: Date) {
  const s = new Date(d)
  s.setUTCHours(0, 0, 0, 0)
  return s
}

/** Quorum from the counts (D8: numbers only). Null when the counts needed are missing. */
export function quorumMet(present: number | null | undefined, required: number | null | undefined): boolean | null {
  if (present === null || present === undefined || required === null || required === undefined) return null
  return present >= required
}

/** Public addresses (decision D15). */
export const meetingsPath = (locale: Locale) => `/${locale}/gram-sabha`
export const meetingPath = (locale: Locale, slug: string) => `/${locale}/gram-sabha/${slug}`

/** Date and time of a meeting, in India time ("15 Dec 2026, 10:30 am"). */
export const formatMeetingTime = (iso: string, locale: Locale) =>
  new Intl.DateTimeFormat(localeTags[locale], { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }).format(new Date(iso))
