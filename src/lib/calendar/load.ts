import 'server-only'

import { cache } from 'react'

import { getPayloadClient } from '@/auth/residentSession'
import { type Locale, locales } from '@/i18n/config'
import { docPath } from '@/utilities/routes'

import { addDays, todayIst } from './days'
import {
  type CalendarDateDoc,
  type CalendarItem,
  calendarDateItems,
  eventItems,
  meetingItems,
  noticeItems,
  sortItems,
  type Window,
} from './items'

/** Past days kept (under "Earlier") and days ahead shown. */
export const DAYS_BACK = 30
export const DAYS_AHEAD = 180

/**
 * Everything on the Village Calendar from a month ago to six months ahead, from public data only:
 * published events, published Gram Sabha meetings, live notices with a calendar date and published
 * Calendar dates. Words missing in this language show in the other one rather than hiding the day.
 */
export const getCalendarItems = cache(async (locale: Locale): Promise<CalendarItem[]> => {
  const payload = await getPayloadClient()
  const today = todayIst()
  const w: Window = { from: addDays(today, -DAYS_BACK), to: addDays(today, DAYS_AHEAD) }
  // Generous edges in UTC; the exact India-day check happens in items.ts.
  const fromIso = `${addDays(w.from, -1)}T00:00:00.000Z`
  const toIso = `${addDays(w.to, 1)}T23:59:59.999Z`
  const PUBLIC = {
    overrideAccess: false,
    user: null,
    locale,
    fallbackLocale: locales.find((l) => l !== locale) ?? false,
    pagination: false,
  } as const

  const [events, meetings, notices, dates] = await Promise.all([
    payload.find({
      collection: 'events',
      where: {
        and: [
          { startDate: { less_than_equal: toIso } },
          {
            or: [
              { startDate: { greater_than_equal: fromIso } },
              { endDate: { greater_than_equal: fromIso } },
            ],
          },
        ],
      },
      limit: 300,
      depth: 0,
      select: { name: true, slug: true, startDate: true, endDate: true, location: true },
      ...PUBLIC,
    }),
    payload.find({
      collection: 'meetings',
      where: {
        and: [
          { startsAt: { greater_than_equal: fromIso } },
          { startsAt: { less_than_equal: toIso } },
        ],
      },
      limit: 300,
      depth: 0,
      select: {
        title: true,
        slug: true,
        startsAt: true,
        venue: true,
        status: true,
        statusNote: true,
      },
      ...PUBLIC,
    }),
    payload.find({
      collection: 'announcements',
      where: {
        and: [
          { calendarDate: { less_than_equal: toIso } },
          {
            or: [
              { calendarDate: { greater_than_equal: fromIso } },
              { calendarEndDate: { greater_than_equal: fromIso } },
            ],
          },
        ],
      },
      limit: 300,
      depth: 0,
      select: { title: true, slug: true, summary: true, calendarDate: true, calendarEndDate: true },
      ...PUBLIC,
    }),
    payload.find({
      collection: 'calendar-dates',
      where: {
        and: [
          { date: { less_than_equal: toIso } },
          {
            or: [
              { repeatUntil: { exists: false } },
              { repeatUntil: { greater_than_equal: fromIso } },
            ],
          },
        ],
      },
      limit: 500,
      depth: 1,
      ...PUBLIC,
    }),
  ])

  const dateDocs: CalendarDateDoc[] = dates.docs.map((d) => ({
    ...d,
    placeName: typeof d.place === 'object' && d.place ? d.place.name : undefined,
    changes: (d.changes ?? []).map((c) => ({ day: c.day, action: c.action, movedTo: c.movedTo })),
  }))

  return sortItems([
    ...eventItems(events.docs, w, (slug) => docPath('events', slug, locale)),
    ...meetingItems(meetings.docs, w, (slug) => `/${locale}/gram-sabha/${slug}`),
    ...noticeItems(notices.docs, w, (slug) => `/${locale}/announcements/${slug}`),
    ...calendarDateItems(dateDocs, w),
  ])
})
