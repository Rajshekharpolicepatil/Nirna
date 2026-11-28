import { describe, expect, it } from 'vitest'

import { hasText } from '@/collections/development/Meetings'
import { noticeKeyOf } from '@/hooks/meetingNotices'
import {
  canMoveMeeting,
  formatMeetingTime,
  isUpcoming,
  MEETING_STATUSES,
  MEETING_TRANSITIONS,
  type MeetingStatus,
  meetingPath,
  meetingsPath,
  quorumMet,
} from '@/lib/development/meetings'

/** Phase 3, Stage 3.4 — the pure rules of meetings. */
describe('meeting statuses', () => {
  const ALL = MEETING_STATUSES.map((s) => s.value)
  // Written out again from the plan.
  const APPROVED: Record<MeetingStatus, MeetingStatus[]> = {
    scheduled: ['held', 'postponed', 'cancelled'],
    postponed: ['scheduled', 'cancelled'],
    held: [],
    cancelled: [],
  }
  it('exactly the approved moves are allowed; held and cancelled are final', () => {
    expect(MEETING_TRANSITIONS).toEqual(APPROVED)
    for (const from of ALL) for (const to of ALL) expect(canMoveMeeting(from, to), `${from} → ${to}`).toBe(from === to || APPROVED[from].includes(to))
  })
})

describe('upcoming, quorum, addresses, time', () => {
  const now = new Date('2026-12-10T06:00:00.000Z')
  it('upcoming = scheduled or postponed, today or later', () => {
    expect(isUpcoming({ status: 'scheduled', startsAt: '2026-12-15T05:00:00.000Z' }, now)).toBe(true)
    expect(isUpcoming({ status: 'postponed', startsAt: '2026-12-10T01:00:00.000Z' }, now)).toBe(true)
    expect(isUpcoming({ status: 'scheduled', startsAt: '2026-12-09T05:00:00.000Z' }, now)).toBe(false)
    expect(isUpcoming({ status: 'held', startsAt: '2026-12-15T05:00:00.000Z' }, now)).toBe(false)
    expect(isUpcoming({ status: 'cancelled', startsAt: '2026-12-15T05:00:00.000Z' }, now)).toBe(false)
  })
  it('quorum from the numbers only; unknown when a number is missing', () => {
    expect(quorumMet(120, 100)).toBe(true)
    expect(quorumMet(100, 100)).toBe(true)
    expect(quorumMet(99, 100)).toBe(false)
    expect(quorumMet(null, 100)).toBeNull()
    expect(quorumMet(50, undefined)).toBeNull()
  })
  it('public addresses (D15)', () => {
    expect(meetingsPath('kn')).toBe('/kn/gram-sabha')
    expect(meetingPath('en', 'gram-sabha-december-2026')).toBe('/en/gram-sabha/gram-sabha-december-2026')
  })
  it('time is shown in India time', () => {
    expect(formatMeetingTime('2026-12-15T05:00:00.000Z', 'en')).toMatch(/15 Dec 2026.*10:30/)
  })
})

describe('notice key and rich text', () => {
  it('a new notice only when the status or the date changes; held sends none', () => {
    const a = noticeKeyOf('scheduled', '2026-12-15T05:00:00.000Z')
    expect(a).toBe('scheduled:2026-12-15T05:00:00.000Z')
    expect(noticeKeyOf('scheduled', new Date('2026-12-15T05:00:00.000Z'))).toBe(a)
    expect(noticeKeyOf('postponed', '2026-12-15T05:00:00.000Z')).not.toBe(a)
    expect(noticeKeyOf('scheduled', '2026-12-16T05:00:00.000Z')).not.toBe(a)
    expect(noticeKeyOf('held', '2026-12-15T05:00:00.000Z')).toBeNull()
    expect(noticeKeyOf('scheduled', null)).toBeNull()
  })
  it('rich text counts only when it holds words', () => {
    const rich = (text: string) => ({ root: { children: [{ type: 'paragraph', children: [{ type: 'text', text }] }] } })
    expect(hasText(rich('Item 1: water supply'))).toBe(true)
    expect(hasText(rich('   '))).toBe(false)
    expect(hasText(null)).toBe(false)
  })
})
