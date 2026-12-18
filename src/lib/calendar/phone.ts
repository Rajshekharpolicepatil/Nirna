import { addDays } from './days'
import type { CalendarItem } from './items'

/**
 * "Add to my phone": an Android phone opens Google Calendar with everything filled in; an iPhone
 * (and a computer) gets a standard calendar file. A repeating date is added as repeating, so the
 * phone itself reminds the villager every week or month.
 */

const BYDAY = {
  mon: 'MO',
  tue: 'TU',
  wed: 'WE',
  thu: 'TH',
  fri: 'FR',
  sat: 'SA',
  sun: 'SU',
} as const

const compactDay = (day: string) => day.replaceAll('-', '')
const compactMoment = (iso: string) =>
  new Date(iso)
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '')

/** The repeat rule, or null for a one-off date. */
export function repeatRule(item: CalendarItem): string | null {
  if (!item.repeat) return null
  const until = item.repeatUntil
    ? `;UNTIL=${item.start ? `${compactDay(item.repeatUntil)}T235959Z` : compactDay(item.repeatUntil)}`
    : ''
  if ('weekdays' in item.repeat) {
    if (!item.repeat.weekdays.length) return null
    return `FREQ=WEEKLY;BYDAY=${item.repeat.weekdays.map((d) => BYDAY[d]).join(',')}${until}`
  }
  return `FREQ=MONTHLY;BYMONTHDAY=${item.repeat.monthDay}${until}`
}

/** Start and end as calendar values: whole days (end not included) or moments in UTC. */
function bounds(item: CalendarItem) {
  if (item.start) {
    const end = item.end ?? new Date(new Date(item.start).getTime() + 3600_000).toISOString()
    return { allDay: false, start: compactMoment(item.start), end: compactMoment(end) }
  }
  return {
    allDay: true,
    start: compactDay(item.day),
    end: compactDay(addDays(item.endDay ?? item.day, 1)),
  }
}

const icsText = (s: string) =>
  s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')

/** A standard calendar file (.ics) for one item. */
export function icsFile(item: CalendarItem, url: string, now = new Date()): string {
  const b = bounds(item)
  const rule = repeatRule(item)
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//NIRNA//Village Calendar//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${item.series ?? item.id}@nirna`,
    `DTSTAMP:${compactMoment(now.toISOString())}`,
    b.allDay ? `DTSTART;VALUE=DATE:${b.start}` : `DTSTART:${b.start}`,
    b.allDay ? `DTEND;VALUE=DATE:${b.end}` : `DTEND:${b.end}`,
    ...(rule ? [`RRULE:${rule}`] : []),
    `SUMMARY:${icsText(item.title)}`,
    ...(item.place ? [`LOCATION:${icsText(item.place)}`] : []),
    `DESCRIPTION:${icsText([item.note, url].filter(Boolean).join('\n'))}`,
    `URL:${url}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ]
  return lines.join('\r\n') + '\r\n'
}

/** Google Calendar's "new event" page with everything filled in. */
export function googleCalendarLink(item: CalendarItem, url: string): string {
  const b = bounds(item)
  const rule = repeatRule(item)
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: item.title,
    dates: `${b.start}/${b.end}`,
    details: [item.note, url].filter(Boolean).join('\n'),
    ctz: 'Asia/Kolkata',
  })
  if (item.place) params.set('location', item.place)
  if (rule) params.set('recur', `RRULE:${rule}`)
  return `https://calendar.google.com/calendar/render?${params.toString()}`
}

/** Opens the phone's calendar with this item (called on a tap). */
export function addToPhone(item: CalendarItem, url: string) {
  const ua = navigator.userAgent
  if (/Android/i.test(ua)) {
    window.open(googleCalendarLink(item, url), '_blank', 'noopener')
    return
  }
  const ics = icsFile(item, url)
  if (/iPhone|iPad|iPod/i.test(ua)) {
    // Safari on an iPhone offers "Add to Calendar" for a calendar file opened like this.
    window.location.href = `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`
    return
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }))
  a.download = 'nirna-calendar.ics'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
}
