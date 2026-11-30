import { describe, expect, it } from 'vitest'

import {
  ANNOUNCEMENT_CATEGORIES,
  announcementPath,
  announcementsPath,
  formatAnnouncementTime,
  hasExpired,
  hasStarted,
  isLive,
  topicFor,
} from '@/lib/development/announcements'

/** Phase 3, Stage 3.5 — the pure rules of announcements. */
describe('timing (checked when read, D12)', () => {
  const now = new Date('2026-12-10T06:00:00.000Z')
  it('started: no "publish from", or that time has passed', () => {
    expect(hasStarted({}, now)).toBe(true)
    expect(hasStarted({ publishFrom: '2026-12-10T05:59:59.000Z' }, now)).toBe(true)
    expect(hasStarted({ publishFrom: '2026-12-10T06:00:01.000Z' }, now)).toBe(false)
  })
  it('expired: only an expiry that has passed', () => {
    expect(hasExpired({}, now)).toBe(false)
    expect(hasExpired({ expiresAt: '2026-12-10T06:00:00.000Z' }, now)).toBe(true)
    expect(hasExpired({ expiresAt: '2026-12-11T00:00:00.000Z' }, now)).toBe(false)
  })
  it('live = started and not expired', () => {
    expect(isLive({ publishFrom: '2026-12-01T00:00:00.000Z', expiresAt: '2026-12-20T00:00:00.000Z' }, now)).toBe(true)
    expect(isLive({ publishFrom: '2026-12-11T00:00:00.000Z' }, now)).toBe(false)
    expect(isLive({ expiresAt: '2026-12-09T00:00:00.000Z' }, now)).toBe(false)
  })
})

describe('topics, categories, addresses', () => {
  it('emergency alerts use the always-delivered topic; every other category uses "Announcement"', () => {
    for (const c of ANNOUNCEMENT_CATEGORIES) expect(topicFor(c.value)).toBe(c.value === 'emergency' ? 'emergency' : 'announcement')
  })
  it('the six approved categories', () => {
    expect(ANNOUNCEMENT_CATEGORIES.map((c) => c.value)).toEqual(['general', 'water', 'electricity', 'road', 'health_safety', 'emergency'])
  })
  it('public addresses and India time', () => {
    expect(announcementsPath('kn')).toBe('/kn/announcements')
    expect(announcementPath('en', 'water-cut')).toBe('/en/announcements/water-cut')
    expect(formatAnnouncementTime('2026-12-15T05:00:00.000Z', 'en')).toMatch(/15 Dec 2026.*10:30/)
  })
})
