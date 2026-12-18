import type { Block, Field } from 'payload'

import { CALENDAR_GROUPS } from '@/lib/calendar/kinds'

const text = (name: string, width: string, description: string): Field => ({
  name,
  type: 'text',
  localized: true,
  admin: { width, description },
})

const onPage = (_: unknown, sibling: { variant?: string }) => sibling?.variant !== 'home'
const onHome = (_: unknown, sibling: { variant?: string }) => sibling?.variant === 'home'

export const GROUP_LABELS: Record<(typeof CALENDAR_GROUPS)[number], string> = {
  event: 'Events and functions',
  gramSabha: 'Gram Sabha and meetings',
  health: 'Health',
  deadline: 'Last dates',
  school: 'School',
  notice: 'Notices',
  other: 'Other',
}

/**
 * The Village Calendar (events, Gram Sabha meetings, notices with a calendar date and Calendar
 * dates; nothing is invented). "Full calendar" goes on the Calendar page; "Home page strip" shows
 * the next few days with a link to the full calendar.
 */
export const VillageCalendarBlock: Block = {
  slug: 'villageCalendar',
  interfaceName: 'VillageCalendarBlock',
  labels: { singular: 'Village calendar', plural: 'Village calendars' },
  fields: [
    {
      name: 'variant',
      type: 'select',
      defaultValue: 'page',
      required: true,
      options: [
        { label: 'Full calendar (Calendar page)', value: 'page' },
        { label: 'Home page strip (next few days)', value: 'home' },
      ],
    },
    {
      type: 'row',
      admin: { condition: onHome },
      fields: [
        text('heading', '50%', 'e.g. "Coming up"'),
        text('linkLabel', '50%', 'Link to the full calendar, e.g. "All dates"'),
      ],
    },
    {
      name: 'labels',
      type: 'group',
      label: 'Words on the page',
      admin: { condition: onPage },
      fields: [
        {
          type: 'row',
          fields: [
            text('todayLabel', '25%', 'e.g. "Today"'),
            text('nextDaysLabel', '25%', 'e.g. "Next 7 days"'),
            text('laterLabel', '25%', 'e.g. "Later"'),
            text('earlierLabel', '25%', 'Past days, e.g. "Earlier"'),
          ],
        },
        {
          type: 'row',
          fields: [
            text('allLabel', '25%', 'Filter button, e.g. "All"'),
            text('allDayLabel', '25%', 'e.g. "All day"'),
            text('daysLabel', '25%', '{n} = number of days, e.g. "{n} days"'),
            text('untilLabel', '25%', '{date} = last day, e.g. "until {date}"'),
          ],
        },
        {
          type: 'row',
          fields: [
            text('everyLabel', '25%', 'Before a weekday, e.g. "Every"'),
            text('monthlyLabel', '25%', '{day} = the date, e.g. "Every month on the {day}th"'),
            text('postponedLabel', '25%', 'e.g. "Postponed"'),
            text('cancelledLabel', '25%', 'e.g. "Cancelled"'),
          ],
        },
        {
          type: 'row',
          fields: [
            text('movedLabel', '25%', '{date} = new day, e.g. "Moved to {date}"'),
            text('addToPhoneLabel', '25%', 'e.g. "Add to my phone"'),
            text('shareLabel', '25%', 'WhatsApp button, e.g. "Share"'),
            text('detailsLabel', '25%', 'Link to its own page, e.g. "Full details"'),
          ],
        },
        {
          type: 'row',
          fields: [
            text('closeLabel', '25%', 'e.g. "Close"'),
            text('prevWeekLabel', '25%', 'Read aloud, e.g. "Previous week"'),
            text('nextWeekLabel', '25%', 'Read aloud, e.g. "Next week"'),
            text('emptyText', '25%', 'When nothing is coming up'),
          ],
        },
      ],
    },
    {
      name: 'groups',
      type: 'group',
      label: 'Group names',
      admin: { condition: onPage, description: 'The filter buttons and labels for each group.' },
      fields: [
        {
          type: 'row',
          fields: CALENDAR_GROUPS.slice(0, 4).map((g) => text(g, '25%', GROUP_LABELS[g])),
        },
        {
          type: 'row',
          fields: CALENDAR_GROUPS.slice(4).map((g) => text(g, '25%', GROUP_LABELS[g])),
        },
      ],
    },
  ],
}
