import type { Block, Field } from 'payload'

const text = (name: string, width = '25%', description?: string): Field => ({
  name,
  type: 'text',
  localized: true,
  admin: { width, ...(description && { description }) },
})
const row = (...fields: Field[]): Field => ({ type: 'row', fields })

/**
 * "Our Achievers" (December 2026): every published Village Update in the category "Achievement",
 * with field and year filters. The words (filters, field and level names, empty messages) are
 * edited here; the achievers themselves come from Village Updates.
 */
export const AchieversListBlock: Block = {
  slug: 'achieversList',
  interfaceName: 'AchieversListBlock',
  labels: { singular: 'Achievers list', plural: 'Achievers lists' },
  fields: [
    {
      type: 'collapsible',
      label: 'Filters',
      fields: [
        row(
          text('allFieldsLabel'),
          text('allYearsLabel'),
          text('yearLabel', '25%', 'Read aloud for the year filter, e.g. "Year"'),
        ),
        row(
          text('educationLabel'),
          text('sportsLabel'),
          text('agricultureLabel'),
          text('artsLabel'),
        ),
        row(
          text('governmentJobLabel'),
          text('defenceLabel'),
          text('socialServiceLabel'),
          text('otherLabel'),
        ),
      ],
    },
    {
      type: 'collapsible',
      label: 'Levels',
      fields: [
        row(text('villageLevel', '33%'), text('talukLevel', '33%'), text('districtLevel', '34%')),
        row(
          text('stateLevel', '33%'),
          text('nationalLevel', '33%'),
          text('internationalLevel', '34%'),
        ),
      ],
    },
    {
      type: 'collapsible',
      label: 'Messages',
      fields: [
        row(
          text('emptyText', '50%', 'Shown while no achievement has been published.'),
          text('noResultsText', '50%'),
        ),
        row(
          text('previousLabel', '33%'),
          text('nextLabel', '33%'),
          text('pageLabel', '34%', 'e.g. "Page {page} of {total}"'),
        ),
        {
          name: 'pageSize',
          type: 'number',
          defaultValue: 12,
          min: 4,
          max: 48,
          admin: { width: '33%' },
        },
      ],
    },
  ],
}
