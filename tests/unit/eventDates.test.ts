import { describe, expect, it } from 'vitest'

import { formatEventWhen, hasEnded } from '@/lib/events/dates'

// India time is UTC+5:30: 2026-12-27 00:00 IST = 2026-12-26T18:30:00Z.
const dayStart = (d: string) => new Date(`${d}T00:00:00+05:30`).toISOString()
const at = (d: string, t: string) => new Date(`${d}T${t}:00+05:30`).toISOString()

describe('formatEventWhen', () => {
  it('shows whole-day ends as dates only', () => {
    expect(formatEventWhen(dayStart('2026-12-27'), dayStart('2026-12-31'), 'en')).toBe('27 Dec 2026 – 31 Dec 2026')
  })
  it('shows a start time and an end on another day', () => {
    expect(formatEventWhen(at('2026-12-27', '18:00'), dayStart('2026-12-31'), 'en')).toBe('27 Dec 2026, 6:00 pm – 31 Dec 2026')
  })
  it('shows only the end time when it ends the same day', () => {
    expect(formatEventWhen(at('2026-12-27', '18:00'), at('2026-12-27', '21:30'), 'en')).toBe('27 Dec 2026, 6:00 pm – 9:30 pm')
  })
  it('shows just the start when there is no end', () => {
    expect(formatEventWhen(at('2026-12-27', '18:00'), null, 'en')).toBe('27 Dec 2026, 6:00 pm')
  })
  it('formats in Kannada', () => {
    const kn = formatEventWhen(dayStart('2026-12-27'), dayStart('2026-12-31'), 'kn')
    expect(kn).toContain('2026')
    expect(kn).toContain('–')
    expect(kn).not.toContain('Dec')
  })
})

describe('hasEnded', () => {
  it('keeps a whole-day event running until that day is over in India', () => {
    const end = dayStart('2026-12-31')
    expect(hasEnded(dayStart('2026-12-27'), end, new Date(at('2026-12-31', '23:59')))).toBe(false)
    expect(hasEnded(dayStart('2026-12-27'), end, new Date(dayStart('2027-01-01')))).toBe(true)
  })
  it('ends at the end time when one is set', () => {
    const start = at('2026-12-27', '18:00')
    const end = at('2026-12-27', '21:00')
    expect(hasEnded(start, end, new Date(at('2026-12-27', '20:59')))).toBe(false)
    expect(hasEnded(start, end, new Date(at('2026-12-27', '21:00')))).toBe(true)
  })
  it('uses the start when there is no end', () => {
    expect(hasEnded(at('2026-12-27', '18:00'), null, new Date(at('2026-12-27', '17:00')))).toBe(false)
  })
})
