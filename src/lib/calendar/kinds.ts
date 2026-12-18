/**
 * Village Calendar groups. Calendar dates pick one of the first five; events, Gram Sabha meetings
 * and notices get their own group automatically. The order is the order of the filter buttons.
 */
export const DATE_KINDS = [
  { value: 'health', label: 'Health (camp, vaccination…)' },
  { value: 'deadline', label: 'Last date (scheme, form, fee…)' },
  { value: 'school', label: 'School' },
  { value: 'event', label: 'Function or programme' },
  { value: 'other', label: 'Other' },
] as const
export type DateKind = (typeof DATE_KINDS)[number]['value']

/** Every group on the calendar, in filter order. */
export const CALENDAR_GROUPS = [
  'event',
  'gramSabha',
  'health',
  'deadline',
  'school',
  'notice',
  'other',
] as const
export type CalendarGroup = (typeof CALENDAR_GROUPS)[number]

export const WEEKDAYS = [
  { value: 'mon', label: 'Monday' },
  { value: 'tue', label: 'Tuesday' },
  { value: 'wed', label: 'Wednesday' },
  { value: 'thu', label: 'Thursday' },
  { value: 'fri', label: 'Friday' },
  { value: 'sat', label: 'Saturday' },
  { value: 'sun', label: 'Sunday' },
] as const
export type Weekday = (typeof WEEKDAYS)[number]['value']
