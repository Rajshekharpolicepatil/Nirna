import type { Block } from 'payload'

import { link } from '@/fields/link'

/**
 * Homepage "Village Pride" (December 2026): the latest published achievements (Village Updates in
 * the category "Achievement"). Hidden completely while there are none.
 */
export const VillagePrideBlock: Block = {
  slug: 'villagePride',
  interfaceName: 'VillagePrideBlock',
  labels: { singular: 'Village Pride (latest achievers)', plural: 'Village Pride' },
  fields: [
    { name: 'heading', type: 'text', localized: true },
    { name: 'subheading', type: 'text', localized: true },
    { name: 'limit', type: 'number', defaultValue: 4, min: 1, max: 8 },
    link({ appearances: false, optional: true, overrides: { name: 'cta', label: 'Button' } }),
  ],
}
