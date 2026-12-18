import { describe, expect, it } from 'vitest'

import { addDays, atIstTime, istDay, istTime, todayIst, weekStart } from '@/lib/calendar/days'
import {
  calendarDateItems,
  eventItems,
  meetingItems,
  noticeItems,
  sortItems,
} from '@/lib/calendar/items'
import { googleCalendarLink, icsFile, repeatRule } from '@/lib/calendar/phone'

const W = { from: '2026-12-01', to: '2027-03-31' }
// A date-only field as Payload stores it from an India browser: midnight India = 18:30 UTC the day before.
const d = (day: string) => `${addDays(day, -1)}T18:30:00.000Z`
const href = (s: string) => `/kn/x/${s}`

describe('India days', () => {
  it('reads stored dates as India days', () => {
    expect(istDay('2026-12-22T18:30:00.000Z')).toBe('2026-12-23')
    expect(istDay('2026-12-23T18:29:00.000Z')).toBe('2026-12-23')
    expect(todayIst(Date.parse('2026-12-31T19:00:00Z'))).toBe('2027-01-01')
  })
  it('knows times and weeks', () => {
    expect(istTime(d('2026-12-23'))).toBeNull()
    expect(istTime('2026-12-23T04:30:00.000Z')).toBe('10:00')
    expect(atIstTime('2026-12-23', '10:00')).toBe('2026-12-23T04:30:00.000Z')
    expect(weekStart('2026-12-27')).toBe('2026-12-21') // Sunday → Monday
    expect(weekStart('2026-12-21')).toBe('2026-12-21')
  })
})

describe('calendar dates', () => {
  it('one-off date, inside and outside the window', () => {
    const items = calendarDateItems(
      [
        { id: 1, title: 'Eye camp', kind: 'health', date: d('2026-12-23') },
        { id: 2, title: 'Too old', kind: 'health', date: d('2026-10-01') },
      ],
      W,
    )
    expect(items).toHaveLength(1)
    expect(items[0]).toMatchObject({ day: '2026-12-23', group: 'health', status: 'scheduled' })
    expect(items[0]!.start).toBeUndefined()
  })

  it('timed date gets start and end on its day', () => {
    const [i] = calendarDateItems(
      [
        {
          id: 1,
          title: 'Camp',
          date: d('2026-12-23'),
          allDay: false,
          startTime: '2026-12-18T04:30:00.000Z', // 10:00 India
          endTime: '2026-12-18T07:30:00.000Z', // 13:00 India
        },
      ],
      W,
    )
    expect(i!.start).toBe('2026-12-23T04:30:00.000Z')
    expect(i!.end).toBe('2026-12-23T07:30:00.000Z')
  })

  it('multi-day date started before the window still shows', () => {
    const items = calendarDateItems(
      [{ id: 1, title: 'Fair', date: d('2026-11-29'), endDate: d('2026-12-02') }],
      W,
    )
    expect(items).toHaveLength(1)
    expect(items[0]).toMatchObject({ day: '2026-11-29', endDay: '2026-12-02' })
  })

  it('weekly repeat on two days, with until', () => {
    const items = calendarDateItems(
      [
        {
          id: 7,
          title: 'Ration',
          date: d('2026-12-01'),
          repeat: 'weekly',
          weekdays: ['mon', 'thu'],
          repeatUntil: d('2026-12-14'),
        },
      ],
      W,
    )
    expect(items.map((i) => i.day)).toEqual([
      '2026-12-03',
      '2026-12-07',
      '2026-12-10',
      '2026-12-14',
    ])
    expect(items.every((i) => i.series === 'date-7')).toBe(true)
  })

  it('monthly on the 31st falls on the last day of short months', () => {
    const items = calendarDateItems(
      [{ id: 3, title: 'Fee', date: d('2026-12-01'), repeat: 'monthly', monthDay: 31 }],
      W,
    )
    expect(items.map((i) => i.day)).toEqual([
      '2026-12-31',
      '2027-01-31',
      '2027-02-28',
      '2027-03-31',
    ])
  })

  it('a monthly date does not start before its first day', () => {
    const items = calendarDateItems(
      [{ id: 3, title: 'Vaccination', date: d('2026-12-20'), repeat: 'monthly', monthDay: 10 }],
      W,
    )
    expect(items[0]!.day).toBe('2027-01-10')
  })

  it('cancelled and moved single days', () => {
    const items = calendarDateItems(
      [
        {
          id: 5,
          title: 'Market',
          date: d('2026-12-01'),
          repeat: 'weekly',
          weekdays: ['wed'],
          repeatUntil: d('2026-12-23'),
          changes: [
            { day: d('2026-12-09'), action: 'cancelled' },
            { day: d('2026-12-16'), action: 'moved', movedTo: d('2026-12-17') },
          ],
        },
      ],
      W,
    )
    expect(sortItems(items).map((i) => `${i.day}:${i.status}`)).toEqual([
      '2026-12-02:scheduled',
      '2026-12-09:cancelled',
      '2026-12-16:moved',
      '2026-12-17:scheduled',
      '2026-12-23:scheduled',
    ])
    expect(items.find((i) => i.status === 'moved')!.movedTo).toBe('2026-12-17')
  })

  it('weekly with no days, missing title, or unknown type', () => {
    expect(
      calendarDateItems(
        [{ id: 1, title: 'X', date: d('2026-12-01'), repeat: 'weekly', weekdays: [] }],
        W,
      ),
    ).toEqual([])
    expect(calendarDateItems([{ id: 1, title: '  ', date: d('2026-12-05') }], W)).toEqual([])
    expect(
      calendarDateItems([{ id: 1, title: 'X', kind: 'nope', date: d('2026-12-05') }], W)[0]!.group,
    ).toBe('other')
  })

  it('postponed whole item keeps its note', () => {
    const [i] = calendarDateItems(
      [
        {
          id: 1,
          title: 'X',
          date: d('2026-12-05'),
          status: 'postponed',
          statusNote: 'New date soon',
        },
      ],
      W,
    )
    expect(i).toMatchObject({ status: 'postponed', statusNote: 'New date soon' })
  })
})

describe('automatic items', () => {
  it('events, meetings and notices', () => {
    const ev = eventItems(
      [
        {
          id: 1,
          name: 'Jatra',
          slug: 'jatra',
          startDate: '2026-12-24T13:30:00.000Z',
          endDate: '2026-12-26T13:30:00.000Z',
          location: 'Temple',
        },
      ],
      W,
      href,
    )
    expect(ev[0]).toMatchObject({
      day: '2026-12-24',
      endDay: '2026-12-26',
      href: '/kn/x/jatra',
      start: '2026-12-24T13:30:00.000Z',
    })

    const m = meetingItems(
      [
        {
          id: 2,
          title: 'Gram Sabha',
          slug: 'gs',
          startsAt: '2026-12-28T05:30:00.000Z',
          venue: 'Office',
          status: 'postponed',
          statusNote: 'Rain',
        },
        { id: 3, title: 'Held', slug: 'h', startsAt: '2026-12-02T05:30:00.000Z', status: 'held' },
      ],
      W,
      href,
    )
    expect(m[0]).toMatchObject({ group: 'gramSabha', status: 'postponed', statusNote: 'Rain' })
    expect(m[1]).toMatchObject({ status: 'scheduled' })

    const n = noticeItems(
      [
        { id: 4, title: 'Water cut', slug: 'w', calendarDate: d('2026-12-29') },
        { id: 5, title: 'No date', slug: 'n' },
      ],
      W,
      href,
    )
    expect(n).toHaveLength(1)
    expect(n[0]).toMatchObject({ group: 'notice', day: '2026-12-29' })
  })

  it('sorts all-day first, then by time', () => {
    const items = sortItems([
      {
        id: 'b',
        group: 'event',
        title: 'B',
        day: '2026-12-05',
        start: '2026-12-05T06:00:00.000Z',
        status: 'scheduled',
      },
      { id: 'a', group: 'event', title: 'A', day: '2026-12-05', status: 'scheduled' },
      { id: 'c', group: 'event', title: 'C', day: '2026-12-04', status: 'scheduled' },
    ])
    expect(items.map((i) => i.id)).toEqual(['c', 'a', 'b'])
  })
})

describe('add to my phone', () => {
  const base = {
    id: 'x',
    group: 'health' as const,
    title: 'Camp, free',
    day: '2026-12-23',
    status: 'scheduled' as const,
  }
  it('all-day file and Google link', () => {
    const ics = icsFile(
      { ...base, place: 'School' },
      'https://nirna.in/kn/calendar',
      new Date('2026-12-18T00:00:00Z'),
    )
    expect(ics).toContain('DTSTART;VALUE=DATE:20261223')
    expect(ics).toContain('DTEND;VALUE=DATE:20261224')
    expect(ics).toContain('SUMMARY:Camp\\, free')
    expect(ics).toContain('LOCATION:School')
    const g = new URL(googleCalendarLink(base, 'https://nirna.in'))
    expect(g.searchParams.get('dates')).toBe('20261223/20261224')
  })
  it('timed and repeating', () => {
    const item = {
      ...base,
      start: '2026-12-23T04:30:00.000Z',
      repeat: { weekdays: ['wed' as const] },
      repeatUntil: '2027-03-31',
      series: 'date-1',
    }
    const ics = icsFile(item, 'u')
    expect(ics).toContain('DTSTART:20261223T043000Z')
    expect(ics).toContain('DTEND:20261223T053000Z')
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=WE;UNTIL=20270331T235959Z')
    expect(ics).toContain('UID:date-1@nirna')
    expect(repeatRule({ ...base, repeat: { monthDay: 10 } })).toBe('FREQ=MONTHLY;BYMONTHDAY=10')
    expect(new URL(googleCalendarLink(item, 'u')).searchParams.get('recur')).toBe(
      'RRULE:FREQ=WEEKLY;BYDAY=WE;UNTIL=20270331T235959Z',
    )
  })
})
