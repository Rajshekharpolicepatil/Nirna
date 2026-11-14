import type { Block, Field } from 'payload'

import { facilityCategories } from '@/collections/Facilities'
import { placeCategories } from '@/collections/Places'

const text = (name: string, width = '50%', description?: string): Field => ({
  name,
  type: 'text',
  localized: true,
  admin: { width, ...(description && { description }) },
})

/**
 * Searchable, filterable card grid of Places or Facilities in chosen categories (e.g. all
 * temples). Lists PUBLISHED entries only. Also holds the labels for those entries' detail pages,
 * so each section can word them its own way ("Related temples", "Related institutions"…).
 */
export const PlaceDirectoryBlock: Block = {
  slug: 'placeDirectory',
  interfaceName: 'PlaceDirectoryBlock',
  labels: { singular: 'Place directory', plural: 'Place directories' },
  fields: [
    {
      type: 'row',
      fields: [text('heading'), text('subheading')],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'source',
          type: 'select',
          required: true,
          defaultValue: 'places',
          options: [
            { label: 'Places (temples, landmarks)', value: 'places' },
            { label: 'Facilities (schools, hospitals, services)', value: 'facilities' },
          ],
          admin: { width: '40%' },
        },
        {
          name: 'categories',
          type: 'select',
          hasMany: true,
          options: [...placeCategories, ...facilityCategories],
          admin: {
            width: '60%',
            description: 'Categories to list (of the chosen source). Empty = all.',
          },
        },
      ],
    },
    {
      type: 'collapsible',
      label: 'Filters and search',
      admin: { initCollapsed: true },
      fields: [
        {
          type: 'row',
          fields: [
            text('allLabel', '33%'),
            text('majorLabel', '33%', 'Shown once an entry is marked "major".'),
            text('otherLabel', '33%'),
          ],
        },
        {
          name: 'categoryFilters',
          type: 'array',
          // Postgres names are limited to 63 characters.
          dbName: 'dir_cat_filters',
          labels: { singular: 'Category filter', plural: 'Category filters' },
          admin: {
            initCollapsed: true,
            description:
              'Buttons after "All", e.g. "Government Schools" → Government school. Their labels also appear as the type badge on each card.',
          },
          fields: [
            {
              type: 'row',
              fields: [
                text('label', '40%'),
                {
                  name: 'categories',
                  type: 'select',
                  hasMany: true,
                  required: true,
                  enumName: 'enum_dir_cat_filter_cats',
                  dbName: 'dir_cat_filter_cats',
                  options: [...placeCategories, ...facilityCategories],
                  admin: { width: '60%' },
                },
              ],
            },
          ],
        },
        {
          type: 'row',
          fields: [
            text('locationLabel', '50%', 'e.g. "By Location". Shown when entries have a locality.'),
            text('searchPlaceholder'),
          ],
        },
      ],
    },
    {
      type: 'collapsible',
      label: 'Messages and buttons',
      admin: { initCollapsed: true },
      fields: [
        { type: 'row', fields: [text('emptyText'), text('noResultsText')] },
        {
          type: 'row',
          fields: [
            text('viewDetailsLabel'),
            {
              name: 'showServices',
              type: 'checkbox',
              label: 'Show up to 3 services on each card',
              admin: { width: '50%', description: 'Facilities only (e.g. healthcare).' },
            },
          ],
        },
      ],
    },
    {
      type: 'collapsible',
      label: 'Detail page labels',
      admin: {
        initCollapsed: true,
        description: 'Headings used on each entry’s own page (e.g. /places/temples/hanuman-temple).',
      },
      fields: [
        {
          name: 'detail',
          type: 'group',
          label: false,
          fields: [
            {
              type: 'row',
              fields: [
                text('aboutHeading', '33%'),
                text('historyHeading', '33%'),
                text('significanceHeading', '33%'),
              ],
            },
            {
              type: 'row',
              fields: [
                text('festivalsHeading', '33%'),
                text('galleryHeading', '33%'),
                text('relatedHeading', '33%'),
              ],
            },
            {
              type: 'row',
              fields: [
                text('locationHeading', '33%'),
                text('addressLabel', '33%'),
                text('contactHeading', '33%'),
              ],
            },
            {
              type: 'row',
              fields: [
                text('phoneLabel', '33%'),
                text('emailLabel', '33%'),
                text('directionsLabel', '33%'),
              ],
            },
            {
              type: 'row',
              fields: [
                text('lastReviewedLabel', '33%'),
                text('unverifiedNote', '67%', 'Shown on entries not yet verified by the administrator.'),
              ],
            },
            {
              type: 'row',
              fields: [
                text('programmesHeading', '33%', 'Schools / college: levels and programmes.'),
                text('servicesHeading', '33%'),
                text('openingHoursLabel', '33%'),
              ],
            },
            {
              type: 'row',
              fields: [
                text('backLabel', '50%', 'e.g. "All temples".'),
                text('viewOnMapLabel', '50%', 'Link to the village map, e.g. "View on Village Map".'),
              ],
            },
          ],
        },
      ],
    },
  ],
}
