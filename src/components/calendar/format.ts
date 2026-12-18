import { addDays as addDay, type Day, daysBetween, INDIA_TZ, istDay } from '@/lib/calendar/days'
import type { CalendarItem } from '@/lib/calendar/items'
import type { CalendarGroup, Weekday } from '@/lib/calendar/kinds'

/** Every word on the calendar comes from the CMS block (kn/en). */
export type CalendarLabels = {
  todayLabel: string
  nextDaysLabel: string
  laterLabel: string
  earlierLabel: string
  allLabel: string
  allDayLabel: string
  daysLabel: string
  untilLabel: string
  everyLabel: string
  monthlyLabel: string
  postponedLabel: string
  cancelledLabel: string
  movedLabel: string
  addToPhoneLabel: string
  shareLabel: string
  detailsLabel: string
  closeLabel: string
  prevWeekLabel: string
  nextWeekLabel: string
  emptyText: string
}

/** One colour per group (dot and date block). Colour is never the only sign: the group name is read aloud and shown in the details. */
export const GROUP_STYLE: Record<CalendarGroup, { dot: string; soft: string }> = {
  event: { dot: 'bg-primary', soft: 'bg-primary-soft text-primary' },
  gramSabha: { dot: 'bg-accent', soft: 'bg-warning-bg text-warning-ink' },
  health: { dot: 'bg-rose-600', soft: 'bg-rose-50 text-rose-800' },
  deadline: { dot: 'bg-danger', soft: 'bg-red-50 text-danger' },
  school: { dot: 'bg-sky-600', soft: 'bg-sky-50 text-sky-800' },
  notice: { dot: 'bg-violet-600', soft: 'bg-violet-50 text-violet-800' },
  other: { dot: 'bg-ink-muted', soft: 'bg-surface-muted text-ink' },
}

type Fmt = (day: Day, opts: Intl.DateTimeFormatOptions) => string

const time = (iso: string, localeTag: string) =>
  new Intl.DateTimeFormat(localeTag, {
    timeZone: INDIA_TZ,
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(iso))

/** "10:00 am – 1:00 pm", "All day", or "3 days · until 24 Dec". */
export function itemWhen(item: CalendarItem, l: CalendarLabels, fmt: Fmt, localeTag: string) {
  const parts: string[] = []
  // A range only when it ends the same day (daily hours); over several days, the start time.
  if (item.start)
    parts.push(
      item.end && istDay(item.end) === istDay(item.start)
        ? `${time(item.start, localeTag)} – ${time(item.end, localeTag)}`
        : time(item.start, localeTag),
    )
  else parts.push(l.allDayLabel)
  if (item.endDay) {
    const n = daysBetween(item.day, item.endDay) + 1
    parts.push(
      `${l.daysLabel.replace('{n}', String(n))} · ${l.untilLabel.replace('{date}', fmt(item.endDay, { day: 'numeric', month: 'short' }))}`,
    )
  }
  return parts.join(' · ')
}

// 2026-12-21 is a Monday: a fixed week to print weekday names in the visitor's language.
const MONDAY = '2026-12-21'
const ORDER: Weekday[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']

/** "Every Wednesday", "Every Monday, Thursday", "Every month on the 10th". */
export function repeatText(item: CalendarItem, l: CalendarLabels, fmt: Fmt) {
  if (!item.repeat) return ''
  if ('weekdays' in item.repeat) {
    const names = ORDER.filter((d) =>
      (item.repeat as { weekdays: Weekday[] }).weekdays.includes(d),
    ).map((d) => fmt(addDay(MONDAY, ORDER.indexOf(d)), { weekday: 'long' }))
    return `${l.everyLabel} ${names.join(', ')}`.trim()
  }
  return l.monthlyLabel.replace('{day}', String(item.repeat.monthDay))
}

/** "Postponed", "Cancelled", "Moved to 10 Jan". */
export function statusText(item: CalendarItem, l: CalendarLabels, fmt: Fmt) {
  if (item.status === 'postponed') return l.postponedLabel
  if (item.status === 'cancelled') return l.cancelledLabel
  if (item.status === 'moved' && item.movedTo)
    return l.movedLabel.replace(
      '{date}',
      fmt(item.movedTo, { weekday: 'short', day: 'numeric', month: 'short' }),
    )
  return ''
}
