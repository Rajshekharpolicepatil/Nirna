import type { Block } from 'payload'

import { categoryIconOptions } from '@/components/places/CategoryIcon'
import { link } from '@/fields/link'

/**
 * Introduction beside a stats panel ("Our Temples", "Our Education Landscape"…).
 * Stat values are typed here so editors control them; enter only verified figures
 * (e.g. "≈ 5", "8+"), or leave the panel empty.
 */
export const CategoryIntroBlock: Block = {
  slug: 'categoryIntro',
  interfaceName: 'CategoryIntroBlock',
  labels: { singular: 'Category intro + stats', plural: 'Category intros' },
  fields: [
    { name: 'heading', type: 'text', localized: true },
    { name: 'text', type: 'textarea', localized: true },
    link({ appearances: false, optional: true, overrides: { name: 'cta', label: 'Button' } }),
    {
      name: 'stats',
      type: 'array',
      maxRows: 5,
      admin: {
        initCollapsed: true,
        description: 'Up to 5 items. Use only verified figures; a stat may also be a short phrase.',
      },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'icon',
              type: 'select',
              options: categoryIconOptions,
              defaultValue: 'temples',
              admin: { width: '34%' },
            },
            {
              name: 'value',
              type: 'text',
              admin: { width: '33%', description: 'e.g. "8+", "≈ 5". Optional.' },
            },
            { name: 'label', type: 'text', localized: true, admin: { width: '33%' } },
          ],
        },
        {
          type: 'row',
          fields: [
            { name: 'sublabel', type: 'text', localized: true, admin: { width: '50%' } },
            {
              name: 'figure',
              type: 'select',
              options: [
                { label: 'Government schools', value: 'governmentSchools' },
                { label: 'Private schools', value: 'privateSchools' },
                { label: 'Colleges', value: 'colleges' },
                { label: 'Government hospitals', value: 'governmentHospitals' },
                { label: 'Private hospitals & clinics', value: 'privateHospitalsAndClinics' },
              ],
              admin: {
                width: '30%',
                description:
                  'Optional: show this Village Profile figure as the value (one source of truth).',
              },
            },
            {
              name: 'figureStyle',
              type: 'select',
              defaultValue: 'approx',
              options: [
                { label: '≈ 5 (approximately)', value: 'approx' },
                { label: '> 6 (more than)', value: 'moreThan' },
                { label: '1 (exact)', value: 'exact' },
              ],
              admin: {
                width: '20%',
                description: 'Used only while Village Profile says counts are approximate.',
                condition: (_, sibling) => Boolean(sibling?.figure),
              },
            },
          ],
        },
      ],
    },
  ],
}
