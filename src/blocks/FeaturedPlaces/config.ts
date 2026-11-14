import type { Block } from 'payload'

import { link } from '@/fields/link'
import { mapGroupLabelFields } from '@/fields/mapGroupLabels'

/**
 * Places and facilities ticked "featured" in the CMS, mixed in one row of cards.
 * Nothing is listed until an editor features a published, verified entry.
 */
export const FeaturedPlacesBlock: Block = {
  slug: 'featuredPlaces',
  interfaceName: 'FeaturedPlacesBlock',
  labels: { singular: 'Featured places', plural: 'Featured places' },
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'heading', type: 'text', localized: true, admin: { width: '50%' } },
        { name: 'subheading', type: 'text', localized: true, admin: { width: '50%' } },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'limit',
          type: 'number',
          defaultValue: 4,
          min: 1,
          max: 12,
          admin: { width: '30%' },
        },
        {
          name: 'emptyText',
          type: 'text',
          localized: true,
          admin: { width: '70%', description: 'Shown while nothing is featured.' },
        },
      ],
    },
    link({ appearances: false, optional: true, overrides: { name: 'viewAll', label: 'View all link' } }),
    mapGroupLabelFields,
  ],
}
