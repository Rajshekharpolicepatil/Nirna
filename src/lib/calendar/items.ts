import type { CalendarGroup, Weekday } from './kinds'
import { WEEKDAYS } from './kinds'
import {
  addDays,
  atIstTime,
  type Day,
  daysBetween,
  daysInMonth,
  istClock,
  istDay,
  istTime,
  weekdayIndex,
} from './days'

/** One thing on one day, ready to show. Everything is plain data (it goes to the phone as is). */
export type CalendarItem = {
  /** Unique on the page. */
  id: string
  /** Same for every day of one repeating date. */
  series?: string
  group: CalendarGroup
  title: string
  day: Day
  /** Last day, for something that runs over several days. */
  endDay?: Day
  /** Start and end moments, only when a time is known. */
  start?: string
  end?: string
  place?: string
  note?: string
  /** Its own page (event, Gram Sabha, notice). */
  href?: string
  status: 'scheduled' | 'postponed' | 'cancelled' | 'moved'
  statusNote?: string
  /** For "moved": the new day. */
  movedTo?: Day
  /** For the new day of a moved date: the day it was moved from. */
  movedFrom?: Day
  repeat?: { weekdays: Weekday[] } | { monthDay: number }
  /** Repeats end on this day (for "add to my phone"). */
  repeatUntil?: Day
}

export type Window = { from: Day; to: Day }

const clean = (s: string | null | undefined) => (s ?? '').trim() || undefined

/** A start (and end) moment from a stored date/time: a time only if one was given. */
function span(startIso: string, endIso?: string | null) {
  const day = istDay(startIso)
  const endDay = endIso ? istDay(endIso) : undefined
  const timed = istTime(startIso) !== null
  return {
    day,
    ...(endDay && endDay !== day ? { endDay } : {}),
    ...(timed ? { start: startIso } : {}),
    ...(timed && endIso && istTime(endIso) !== null ? { end: endIso } : {}),
  }
}

/** Is any part of [day, endDay] inside the window? */
const inWindow = (w: Window, day: Day, endDay?: Day) => day <= w.to && (endDay ?? day) >= w.from

type EventDoc = {
  id: number
  name?: string | null
  slug?: string | null
  startDate: string
  endDate?: string | null
  location?: string | null
}
export function eventItems(
  docs: EventDoc[],
  w: Window,
  href: (slug: string) => string,
): CalendarItem[] {
  return docs.flatMap((d) => {
    const title = clean(d.name)
    if (!title || !d.startDate) return []
    const s = span(d.startDate, d.endDate)
    if (!inWindow(w, s.day, s.endDay)) return []
    return [
      {
        id: `event-${d.id}`,
        group: 'event' as const,
        title,
        ...s,
        place: clean(d.location),
        href: d.slug ? href(d.slug) : undefined,
        status: 'scheduled' as const,
      },
    ]
  })
}

type MeetingDoc = {
  id: number
  title?: string | null
  slug?: string | null
  startsAt: string
  venue?: string | null
  status?: string | null
  statusNote?: string | null
}
export function meetingItems(
  docs: MeetingDoc[],
  w: Window,
  href: (slug: string) => string,
): CalendarItem[] {
  return docs.flatMap((d) => {
    const title = clean(d.title)
    if (!title || !d.startsAt) return []
    const s = span(d.startsAt)
    if (!inWindow(w, s.day)) return []
    const status = d.status === 'postponed' || d.status === 'cancelled' ? d.status : 'scheduled'
    return [
      {
        id: `meeting-${d.id}`,
        group: 'gramSabha' as const,
        title,
        ...s,
        place: clean(d.venue),
        href: d.slug ? href(d.slug) : undefined,
        status,
        statusNote: status === 'scheduled' ? undefined : clean(d.statusNote),
      },
    ]
  })
}

type NoticeDoc = {
  id: number
  title?: string | null
  slug?: string | null
  summary?: string | null
  calendarDate?: string | null
  calendarEndDate?: string | null
}
export function noticeItems(
  docs: NoticeDoc[],
  w: Window,
  href: (slug: string) => string,
): CalendarItem[] {
  return docs.flatMap((d) => {
    const title = clean(d.title)
    if (!title || !d.calendarDate) return []
    const s = span(d.calendarDate, d.calendarEndDate)
    if (!inWindow(w, s.day, s.endDay)) return []
    return [
      {
        id: `notice-${d.id}`,
        group: 'notice' as const,
        title,
        ...s,
        note: clean(d.summary),
        href: d.slug ? href(d.slug) : undefined,
        status: 'scheduled' as const,
      },
    ]
  })
}

export type CalendarDateDoc = {
  id: number
  title?: string | null
  kind?: string | null
  date: string
  endDate?: string | null
  allDay?: boolean | null
  startTime?: string | null
  endTime?: string | null
  location?: string | null
  placeName?: string | null
  note?: string | null
  repeat?: string | null
  weekdays?: string[] | null
  monthDay?: number | null
  repeatUntil?: string | null
  changes?: { day: string; action: string; movedTo?: string | null }[] | null
  status?: string | null
  statusNote?: string | null
}

const KINDS = new Set(['health', 'deadline', 'school', 'event', 'other'])
const WEEKDAY_VALUES = WEEKDAYS.map((d) => d.value)

/** The days a calendar date falls on inside the window (its first day for a one-off date). */
export function repeatDays(d: CalendarDateDoc, w: Window): Day[] {
  const first = istDay(d.date)
  const until = d.repeatUntil ? istDay(d.repeatUntil) : undefined
  const last = until && until < w.to ? until : w.to
  if (d.repeat === 'weekly') {
    const on = new Set((d.weekdays ?? []).map((v) => WEEKDAY_VALUES.indexOf(v as Weekday)))
    if (!on.size) return []
    const out: Day[] = []
    for (let day = first > w.from ? first : w.from; day <= last; day = addDays(day, 1)) {
      if (on.has(weekdayIndex(day))) out.push(day)
    }
    return out
  }
  if (d.repeat === 'monthly') {
    const want = d.monthDay
    if (!want || want < 1 || want > 31) return []
    const out: Day[] = []
    let [y, m] = first.split('-').map(Number) as [number, number]
    for (let i = 0; i < 400; i++) {
      const day = `${y}-${String(m).padStart(2, '0')}-${String(Math.min(want, daysInMonth(y, m))).padStart(2, '0')}`
      if (day > last) break
      if (day >= first && day >= w.from) out.push(day)
      m += 1
      if (m > 12) {
        m = 1
        y += 1
      }
    }
    return out
  }
  return [first]
}

/** A calendar date as one item per day it happens (moved and skipped days marked). */
export function calendarDateItems(docs: CalendarDateDoc[], w: Window): CalendarItem[] {
  return docs.flatMap((d) => {
    const title = clean(d.title)
    if (!title || !d.date) return []
    const group = (KINDS.has(d.kind ?? '') ? d.kind : 'other') as CalendarGroup
    const length = d.endDate ? Math.max(0, daysBetween(istDay(d.date), istDay(d.endDate))) : 0
    const timed = d.allDay === false && d.startTime
    const seriesStatus =
      d.status === 'postponed' || d.status === 'cancelled' ? d.status : 'scheduled'
    const repeats = d.repeat === 'weekly' || d.repeat === 'monthly'
    const changes = new Map((repeats ? (d.changes ?? []) : []).map((c) => [istDay(c.day), c]))

    const base = {
      group,
      title,
      place: clean(d.location) ?? clean(d.placeName),
      note: clean(d.note),
      statusNote: seriesStatus === 'scheduled' ? undefined : clean(d.statusNote),
      ...(repeats
        ? {
            series: `date-${d.id}`,
            repeat:
              d.repeat === 'weekly'
                ? {
                    weekdays: (d.weekdays ?? []).filter((v): v is Weekday =>
                      WEEKDAY_VALUES.includes(v as Weekday),
                    ),
                  }
                : { monthDay: d.monthDay ?? 1 },
            ...(d.repeatUntil ? { repeatUntil: istDay(d.repeatUntil) } : {}),
          }
        : {}),
    }
    const on = (day: Day, extra: Partial<CalendarItem> = {}): CalendarItem => ({
      ...base,
      id: `date-${d.id}-${day}`,
      day,
      ...(length ? { endDay: addDays(day, length) } : {}),
      ...(timed ? { start: atIstTime(day, istClock(d.startTime!)) } : {}),
      ...(timed && d.endTime ? { end: atIstTime(day, istClock(d.endTime)) } : {}),
      status: seriesStatus,
      ...extra,
    })

    const items: CalendarItem[] = []
    // A whole-range window for one-off dates that started before it but are still running.
    const from = { ...w, from: length ? addDays(w.from, -length) : w.from }
    for (const day of repeatDays(d, from)) {
      const change = changes.get(day)
      if (!change) items.push(on(day))
      else if (change.action === 'moved' && change.movedTo) {
        const to = istDay(change.movedTo)
        items.push(on(day, { status: 'moved', movedTo: to }))
        if (inWindow(w, to))
          items.push(on(to, { id: `date-${d.id}-${day}-to-${to}`, movedFrom: day }))
      } else items.push(on(day, { status: 'cancelled' }))
    }
    return items.filter((i) => inWindow(w, i.day, i.endDay))
  })
}

/** Everything in day order: all-day items first, then by time, then by title. */
export const sortItems = (items: CalendarItem[]) =>
  [...items].sort(
    (a, b) =>
      a.day.localeCompare(b.day) ||
      (a.start ? 1 : 0) - (b.start ? 1 : 0) ||
      (a.start ?? '').localeCompare(b.start ?? '') ||
      a.title.localeCompare(b.title),
  )
