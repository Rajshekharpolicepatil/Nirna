import { localeTags, type Locale } from '@/i18n/config'

/**
 * Event dates as shown on the event page, in India time. An editor who leaves the time at
 * midnight (00:00) means "the whole day", so that end is shown as a date only.
 */
const TIME_ZONE = 'Asia/Kolkata'

const parts = (iso: string) => {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: TIME_ZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(new Date(iso))
      .map((x) => [x.type, x.value]),
  )
  return { day: `${p.year}-${p.month}-${p.day}`, midnight: p.hour === '00' && p.minute === '00' }
}

/** "27 Dec 2026, 6:00 pm – 9:00 pm", "27 Dec 2026 – 31 Dec 2026", "27 Dec 2026, 6:00 pm". */
export function formatEventWhen(startDate: string, endDate: string | null | undefined, locale: Locale): string {
  const tag = localeTags[locale]
  const date = new Intl.DateTimeFormat(tag, { dateStyle: 'medium', timeZone: TIME_ZONE })
  const dateTime = new Intl.DateTimeFormat(tag, { dateStyle: 'medium', timeStyle: 'short', timeZone: TIME_ZONE })
  const time = new Intl.DateTimeFormat(tag, { timeStyle: 'short', timeZone: TIME_ZONE })
  const s = parts(startDate)
  const show = (iso: string, midnight: boolean) => (midnight ? date : dateTime).format(new Date(iso))
  const start = show(startDate, s.midnight)
  if (!endDate || new Date(endDate).getTime() === new Date(startDate).getTime()) return start
  const e = parts(endDate)
  if (e.day === s.day) return e.midnight ? start : `${start} – ${time.format(new Date(endDate))}`
  return `${start} – ${show(endDate, e.midnight)}`
}

/**
 * True once the event is over: after its end (or start) time, or — for an end left at midnight
 * ("the whole day") — once that day is over in India.
 */
export function hasEnded(startDate: string, endDate: string | null | undefined, now: Date = new Date()): boolean {
  const last = endDate || startDate
  const end = new Date(last)
  if (parts(last).midnight) end.setTime(end.getTime() + 24 * 60 * 60 * 1000)
  return now.getTime() >= end.getTime()
}
