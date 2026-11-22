import type { Section } from './sectionDetail'

/** Places sections with their own detail pages (see `utilities/routes.ts` for the addresses). */
export const SECTIONS = {
  // Places of worship: temples, churches and masjids (the section's wording is in the CMS).
  temples: { collection: 'places', categories: ['temple', 'church', 'masjid'], sectionPage: 'temples' },
  // Landmarks, historical and public places: /places/<slug>; labels from the Places page.
  otherPlaces: {
    collection: 'places',
    categories: ['historical', 'landmark', 'public'],
    sectionPage: 'places',
  },
  education: {
    collection: 'facilities',
    categories: ['government-school', 'private-school', 'college'],
    sectionPage: 'education',
  },
  healthcare: {
    collection: 'facilities',
    categories: ['government-hospital', 'private-hospital', 'clinic'],
    sectionPage: 'healthcare',
  },
  facilities: {
    collection: 'facilities',
    categories: ['bank', 'bus-stop', 'government-office', 'public-facility', 'other-service'],
    sectionPage: 'facilities',
  },
} as const satisfies Record<string, Section>
