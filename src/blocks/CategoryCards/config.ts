import type { Block } from 'payload'

import { categoryIconOptions } from '@/components/places/CategoryIcon'
import { link } from '@/fields/link'

/** The large category tiles on the Places overview (Temples, Education, Healthcare, Facilities). */
export const CategoryCardsBlock: Block = {
  slug: 'categoryCards',
  interfaceName: 'CategoryCardsBlock',
  labels: { singular: 'Category cards', plural: 'Category cards' },
  fields: [
    { name: 'heading', type: 'text', localized: true },
    { name: 'subheading', type: 'text', localized: true },
    {
      name: 'cards',
      type: 'array',
      minRows: 1,
      maxRows: 6,
      admin: { initCollapsed: true },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'icon',
              type: 'select',
              options: categoryIconOptions,
              defaultValue: 'temples',
              admin: { width: '30%' },
            },
            { name: 'title', type: 'text', localized: true, required: true, admin: { width: '70%' } },
          ],
        },
        { name: 'description', type: 'textarea', localized: true },
        {
          name: 'image',
          type: 'upload',
          relationTo: 'media',
          admin: { description: 'Optional. Use a genuine Nirna photo; otherwise the icon is shown.' },
        },
        link({ appearances: false, optional: true, overrides: { name: 'cta', label: 'Button' } }),
      ],
    },
  ],
}
