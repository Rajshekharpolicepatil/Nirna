import type { CollectionConfig, Field } from 'payload'
import { hiddenUnlessModule, moduleAccess, publishGuard } from '@/access/permissions'

import { auditRecord } from '@/hooks/auditTrail'
import { revalidateHooks } from '@/hooks/revalidateSite'
import { DATE_KINDS, WEEKDAYS } from '@/lib/calendar/kinds'
import { withContentWorkflow } from '@/lib/content/workflow'

const datesGuard = publishGuard('calendar-dates')
const datesAudit = auditRecord('calendar-dates', 'calendar-dates', 'title')

const dayOnly = { pickerAppearance: 'dayOnly', displayFormat: 'd MMM yyyy' } as const
const timeOnly = {
  pickerAppearance: 'timeOnly',
  timeIntervals: 15,
  displayFormat: 'h:mm a',
} as const

type Sibling = { allDay?: boolean; repeat?: string; action?: string }
const timed = (_: unknown, s: Sibling) => s?.allDay === false
const weekly = (_: unknown, s: Sibling) => s?.repeat === 'weekly'
const monthly = (_: unknown, s: Sibling) => s?.repeat === 'monthly'
const repeating = (_: unknown, s: Sibling) => Boolean(s?.repeat && s.repeat !== 'none')

const onOrAfter =
  (other: string, message: string) =>
  (value: unknown, { data }: { data: Record<string, unknown> }) => {
    if (!value || !data?.[other]) return true
    return String(value).slice(0, 10) >= String(data[other]).slice(0, 10) ? true : message
  }

const scheduleFields: Field[] = [
  {
    type: 'row',
    fields: [
      {
        name: 'date',
        label: 'Date',
        type: 'date',
        required: true,
        index: true,
        admin: { width: '50%', date: dayOnly, description: 'For a repeating date: the first day.' },
      },
      {
        name: 'endDate',
        label: 'Last day',
        type: 'date',
        validate: onOrAfter('date', 'The last day must be on or after the date.'),
        admin: { width: '50%', date: dayOnly, description: 'Only if it runs over several days.' },
      },
    ],
  },
  {
    name: 'allDay',
    label: 'All day',
    type: 'checkbox',
    defaultValue: true,
    admin: { description: 'Untick to give a start and end time.' },
  },
  {
    type: 'row',
    admin: { condition: timed },
    fields: [
      { name: 'startTime', label: 'From', type: 'date', admin: { width: '50%', date: timeOnly } },
      { name: 'endTime', label: 'Until', type: 'date', admin: { width: '50%', date: timeOnly } },
    ],
  },
  {
    type: 'row',
    fields: [
      {
        name: 'location',
        label: 'Where',
        type: 'text',
        localized: true,
        maxLength: 120,
        admin: { width: '50%', placeholder: 'Anganwadi, Panchayat office…' },
      },
      {
        name: 'place',
        type: 'relationship',
        relationTo: 'places',
        admin: { width: '50%', description: 'Optional: the Place, for a link to it.' },
      },
    ],
  },
  {
    name: 'note',
    type: 'textarea',
    localized: true,
    maxLength: 300,
    admin: { description: 'One or two lines: what to bring, who it is for…' },
  },
]

const repeatFields: Field[] = [
  {
    name: 'repeat',
    type: 'select',
    defaultValue: 'none',
    required: true,
    options: [
      { label: 'Does not repeat', value: 'none' },
      { label: 'Every week', value: 'weekly' },
      { label: 'Every month', value: 'monthly' },
    ],
  },
  {
    name: 'weekdays',
    label: 'On',
    type: 'select',
    hasMany: true,
    options: [...WEEKDAYS],
    admin: { condition: weekly, description: 'One or more days, e.g. Monday and Thursday.' },
    validate: (value: unknown, { siblingData }: { siblingData: Sibling }) =>
      siblingData?.repeat !== 'weekly' || (Array.isArray(value) && value.length > 0)
        ? true
        : 'Pick at least one day.',
  },
  {
    name: 'monthDay',
    label: 'Day of the month',
    type: 'number',
    min: 1,
    max: 31,
    admin: {
      condition: monthly,
      description: 'e.g. 10 for the 10th. 29–31: the last day in shorter months.',
    },
    validate: (value: unknown, { siblingData }: { siblingData: Sibling }) =>
      siblingData?.repeat !== 'monthly' || (typeof value === 'number' && value >= 1 && value <= 31)
        ? true
        : 'Enter a day from 1 to 31.',
  },
  {
    name: 'repeatUntil',
    label: 'Repeat until',
    type: 'date',
    validate: onOrAfter('date', 'Must be on or after the first day.'),
    admin: {
      condition: repeating,
      date: dayOnly,
      description: 'Optional. Empty = keeps repeating.',
    },
  },
  {
    name: 'changes',
    label: 'Changes to single days',
    type: 'array',
    admin: {
      condition: repeating,
      initCollapsed: true,
      description: 'A day it does not happen (e.g. a holiday), or a day it moves to.',
    },
    fields: [
      {
        type: 'row',
        fields: [
          { name: 'day', type: 'date', required: true, admin: { width: '34%', date: dayOnly } },
          {
            name: 'action',
            type: 'select',
            required: true,
            defaultValue: 'cancelled',
            options: [
              { label: 'Not on this day', value: 'cancelled' },
              { label: 'Moved to another day', value: 'moved' },
            ],
            admin: { width: '33%' },
          },
          {
            name: 'movedTo',
            label: 'New day',
            type: 'date',
            admin: {
              width: '33%',
              date: dayOnly,
              condition: (_: unknown, s: Sibling) => s?.action === 'moved',
            },
            validate: (value: unknown, { siblingData }: { siblingData: Sibling }) =>
              siblingData?.action !== 'moved' || value ? true : 'Pick the new day.',
          },
        ],
      },
    ],
  },
]

/**
 * Village Calendar dates (/calendar) that have no other home: health camps, vaccination days, last
 * dates, school days, market and ration days. Events, Gram Sabha meetings and notices with a
 * calendar date appear on the calendar by themselves, so they are never entered here twice.
 */
export const CalendarDates: CollectionConfig = withContentWorkflow({
  slug: 'calendar-dates',
  labels: { singular: 'Calendar date', plural: 'Calendar dates' },
  admin: {
    group: 'Village',
    hidden: hiddenUnlessModule('calendar-dates'),
    useAsTitle: 'title',
    defaultColumns: ['title', 'kind', 'date', 'repeat', 'status', '_status'],
    description:
      'Dates on the public Village Calendar. Events, Gram Sabha meetings and notices with a calendar date are shown there automatically: add them here only if they are not entered anywhere else.',
  },
  defaultSort: '-date',
  versions: { drafts: true, maxPerDoc: 20 },
  hooks: {
    afterChange: [...revalidateHooks.afterChange, datesAudit.afterChange],
    afterDelete: [...revalidateHooks.afterDelete, datesAudit.afterDelete],
    beforeOperation: [datesGuard.beforeOperation],
    beforeChange: [datesGuard.beforeChange],
  },
  // Super Admin; others only through a role or Extra permissions (Calendar dates).
  access: moduleAccess('calendar-dates'),
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
      localized: true,
      maxLength: 120,
      admin: { description: 'What villagers look for, e.g. "Vaccination day", "Free eye camp".' },
    },
    // Layout only (unnamed tabs keep every field where it is in the database).
    {
      type: 'tabs',
      tabs: [
        { label: 'When and where', fields: scheduleFields },
        { label: 'Repeats', fields: repeatFields },
      ],
    },
    {
      name: 'kind',
      label: 'Type',
      type: 'select',
      required: true,
      defaultValue: 'other',
      options: [...DATE_KINDS],
      admin: { position: 'sidebar', description: 'Sets its colour and filter button.' },
    },
    {
      name: 'status',
      type: 'select',
      enumName: 'enum_calendar_dates_date_status',
      required: true,
      defaultValue: 'scheduled',
      options: [
        { label: 'As planned', value: 'scheduled' },
        { label: 'Postponed', value: 'postponed' },
        { label: 'Cancelled', value: 'cancelled' },
      ],
      admin: {
        position: 'sidebar',
        description: 'Postponed or cancelled stays on the calendar, crossed out, so people know.',
      },
    },
    {
      name: 'statusNote',
      label: 'Status note',
      type: 'text',
      localized: true,
      maxLength: 120,
      admin: {
        position: 'sidebar',
        condition: (data) => data?.status && data.status !== 'scheduled',
        placeholder: 'Moved to 10 January',
      },
    },
  ],
})
