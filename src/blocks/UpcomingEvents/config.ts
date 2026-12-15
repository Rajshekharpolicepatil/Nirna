import type { Block, Field } from 'payload'

const text = (name: string, width = '33%'): Field => ({ name, type: 'text', localized: true, admin: { width } })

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
    {
      // Words on each event's own page (/events/<slug>); the first Upcoming events box on the
      // Village Updates page supplies them.
      name: 'detail',
      type: 'group',
      label: 'Event page',
      admin: { description: "Words used on each event's own page." },
      fields: [
        { type: 'row', fields: [text('whenLabel'), text('whereLabel'), text('placeLinkLabel')] },
        { type: 'row', fields: [text('galleryHeading'), text('endedNotice'), text('backLabel')] },
      ],
    },
  ],
}
