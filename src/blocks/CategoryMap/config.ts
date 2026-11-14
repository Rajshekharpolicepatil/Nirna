import type { Block } from 'payload'

import { MAP_GROUP_KEYS } from '@/components/map/config'
import { link } from '@/fields/link'
import { mapGroupLabelFields } from '@/fields/mapGroupLabels'

/**
 * Compact map of the village with a short list beside it. Shows only published locations with
 * verified coordinates (same rules as the Village Map page), optionally limited to some categories.
 */
export const CategoryMapBlock: Block = {
  slug: 'categoryMap',
  interfaceName: 'CategoryMapBlock',
  labels: { singular: 'Category map', plural: 'Category maps' },
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'heading', type: 'text', localized: true, admin: { width: '50%' } },
        { name: 'subheading', type: 'text', localized: true, admin: { width: '50%' } },
      ],
    },
    {
      name: 'groups',
      type: 'select',
      hasMany: true,
      options: MAP_GROUP_KEYS.map((g) => ({ label: g[0].toUpperCase() + g.slice(1), value: g })),
      admin: { description: 'Categories to show. Leave empty to show all.' },
    },
    {
      name: 'emptyText',
      type: 'text',
      localized: true,
      admin: { description: 'Shown while no verified locations are published.' },
    },
    {
      type: 'row',
      fields: [
        { name: 'viewDetailsLabel', type: 'text', localized: true, admin: { width: '33%' } },
        {
          name: 'directionsLabel',
          type: 'text',
          localized: true,
          admin: { width: '33%', description: 'Google Maps link in the list. Empty hides it.' },
        },
        {
          name: 'listLimit',
          type: 'number',
          defaultValue: 5,
          min: 0,
          max: 20,
          admin: { width: '34%', description: 'Items listed beside the map (0 hides the list).' },
        },
      ],
    },
    {
      type: 'collapsible',
      label: '"Near me" button',
      admin: { initCollapsed: true },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'nearMeLabel',
              type: 'text',
              localized: true,
              admin: { width: '50%', description: 'e.g. "Near me". Empty hides the button.' },
            },
            {
              name: 'youAreHereLabel',
              type: 'text',
              localized: true,
              admin: { width: '50%', description: 'Tooltip on the visitor’s dot.' },
            },
          ],
        },
        {
          name: 'nearMeNote',
          type: 'text',
          localized: true,
          admin: { description: 'Privacy note under the button.' },
        },
        {
          name: 'nearMeErrorText',
          type: 'text',
          localized: true,
          admin: { description: 'Shown when the location is unavailable or permission is denied.' },
        },
      ],
    },
    link({ appearances: false, optional: true, overrides: { name: 'cta', label: 'Full map link' } }),
    mapGroupLabelFields,
  ],
}
