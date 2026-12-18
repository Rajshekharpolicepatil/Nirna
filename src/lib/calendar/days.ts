/**
 * Day arithmetic for the Village Calendar. A "day" is a plain "YYYY-MM-DD" string in India time,
 * so a date never slips to the day before or after because of the time zone.
 */
export type Day = string

const IST_MS = 5.5 * 3600_000
export const INDIA_TZ = 'Asia/Kolkata'

const toUtc = (day: Day) => {
  const [y, m, d] = day.split('-').map(Number)
  return Date.UTC(y!, m! - 1, d!)
}
const fromUtc = (ms: number): Day => new Date(ms).toISOString().slice(0, 10)

/** The India day of a stored date/time ("2026-12-22T18:30:00Z" → "2026-12-23"). */
export const istDay = (iso: string): Day => fromUtc(new Date(iso).getTime() + IST_MS)

/** Today in India. */
export const todayIst = (now = Date.now()): Day => fromUtc(now + IST_MS)

export const addDays = (day: Day, n: number): Day => fromUtc(toUtc(day) + n * 86_400_000)

export const daysBetween = (from: Day, to: Day) =>
  Math.round((toUtc(to) - toUtc(from)) / 86_400_000)

/** 0 = Monday … 6 = Sunday. */
export const weekdayIndex = (day: Day) => (new Date(toUtc(day)).getUTCDay() + 6) % 7

/** The Monday of the week that holds this day. */
export const weekStart = (day: Day) => addDays(day, -weekdayIndex(day))

export const daysInMonth = (year: number, month1: number) =>
  new Date(Date.UTC(year, month1, 0)).getUTCDate()

/** "HH:MM" India time of a stored date/time, or null when it is midnight (no time given). */
export function istTime(iso: string): string | null {
  const t = new Date(new Date(iso).getTime() + IST_MS).toISOString().slice(11, 16)
  return t === '00:00' ? null : t
}

/** A day plus an India "HH:MM" as a stored date/time. */
export const atIstTime = (day: Day, hhmm: string) =>
  new Date(
    toUtc(day) + Number(hhmm.slice(0, 2)) * 3600_000 + Number(hhmm.slice(3, 5)) * 60_000 - IST_MS,
  ).toISOString()

/** A day as a Date at noon UTC, safe to format with any time zone in India. */
export const dayAsDate = (day: Day) => new Date(toUtc(day) + 12 * 3600_000)

/** "HH:MM" India time of a stored date/time (for the time-only fields). */
export const istClock = (iso: string) =>
  new Date(new Date(iso).getTime() + IST_MS).toISOString().slice(11, 16)
