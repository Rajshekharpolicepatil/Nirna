import type { Block } from 'payload'

/** Next few published events from the Events collection (dates from the CMS, nothing invented). */
export const UpcomingEventsBlock: Block = {
  slug: 'upcomingEvents',
  interfaceName: 'UpcomingEventsBlock',
  labels: { singular: 'Upcoming events', plural: 'Upcoming events' },
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'heading', type: 'text', localized: true, admin: { width: '50%' } },
        { name: 'limit', type: 'number', defaultValue: 4, min: 1, max: 12, admin: { width: '50%' } },
      ],
    },
    { name: 'emptyText', type: 'text', localized: true, admin: { description: 'Shown while no events are planned.' } },
  ],
}
