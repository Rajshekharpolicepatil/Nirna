import type { CollectionConfig, Field } from 'payload'
import {
  assignedToField,
  hiddenUnlessModule,
  moduleAccess,
  publishGuard,
} from '@/access/permissions'

import { coordinateFields, reservedSlug, seoFields, slugField, verificationFields } from '@/fields'
import { auditRecord } from '@/hooks/auditTrail'
import { revalidateHooks } from '@/hooks/revalidateSite'
import { previewAdmin } from '@/utilities/generatePreviewPath'
import { blankUntilVerified } from '@/access/fieldRead'
import { withContentWorkflow } from '@/lib/content/workflow'

/**
 * Landmarks etc. live at /places/<slug>, so a Place may not take the address of a section page
 * there (e.g. /places/temples). Keep in sync with the routes under app/[locale]/places/.
 */
const RESERVED_PLACE_SLUGS = ['temples']

const placesGuard = publishGuard('places')
const placesAudit = auditRecord('places', 'places', 'name')

/**
 * Places of worship: one list for Places, Map Locations, the Place Directory block, the section
 * addresses (utilities/routes.ts) and the map (components/map/config.ts). Each has its own icon.
 */
export const religiousCategories = [
  { label: 'Temple', value: 'temple' },
  { label: 'Church', value: 'church' },
  { label: 'Masjid', value: 'masjid' },
] as const
export const RELIGIOUS_CATEGORY_VALUES = religiousCategories.map((c) => c.value)

export const placeCategories = [
  ...religiousCategories,
  { label: 'Historical place', value: 'historical' },
  { label: 'Landmark', value: 'landmark' },
  { label: 'Public place', value: 'public' },
]

/**
 * A rich-text section that is shown on the public page ONLY when its "verified" box is ticked
 * in that language
 * (history, significance and festivals must never be guessed — requirements §5.5).
 */
const verifiedSection = (name: string, label: string): Field => ({
  type: 'collapsible',
  label,
  admin: { initCollapsed: true },
  fields: [
    // Phase 1 (K12): unverified text stays out of the public API too.
    {
      name,
      type: 'richText',
      localized: true,
      label,
      hooks: { afterRead: [blankUntilVerified(`${name}Verified`)] },
    },
    {
      name: `${name}Verified`,
      type: 'checkbox',
      // Per language: verifying the Kannada text must not publish an unchecked English one.
      localized: true,
      defaultValue: false,
      label: `${label}: verified (show on the website)`,
    },
  ],
})

/** Temples, historical places and landmarks (requirements §11.5). */
export const Places: CollectionConfig = withContentWorkflow({
  slug: 'places',
  admin: {
    ...previewAdmin('places'),
    group: 'Village',
    hidden: hiddenUnlessModule('places'),
    useAsTitle: 'name',
    defaultColumns: ['name', 'category', 'featured', 'verificationStatus', '_status'],
  },
  versions: { drafts: true, maxPerDoc: 20 },
  hooks: {
    afterChange: [...revalidateHooks.afterChange, placesAudit.afterChange],
    afterDelete: [...revalidateHooks.afterDelete, placesAudit.afterDelete],
    beforeOperation: [placesGuard.beforeOperation],
    beforeChange: [placesGuard.beforeChange],
  },
  // Super Admin, and Panchayat Staff per their places permissions (access/permissions.ts).
  access: moduleAccess('places'),
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
      localized: true,
      admin: { description: 'Confirm the official spelling in each language before publishing.' },
    },
    reservedSlug(slugField('name'), RESERVED_PLACE_SLUGS),
    {
      name: 'category',
      type: 'select',
      required: true,
      options: placeCategories,
      admin: { position: 'sidebar' },
    },
    {
      name: 'featured',
      type: 'checkbox',
      defaultValue: false,
      label: 'Show on homepage (Explore Nirna)',
      admin: { position: 'sidebar' },
    },
    {
      name: 'featuredOnOverview',
      type: 'checkbox',
      defaultValue: false,
      label: 'Feature on the Places overview',
      admin: {
        position: 'sidebar',
        description: 'Shown under "Featured Places" on /places once the entry is verified.',
      },
    },
    {
      name: 'major',
      type: 'checkbox',
      defaultValue: false,
      label: 'Major temple',
      admin: {
        position: 'sidebar',
        description:
          'Tick only when the temple is reliably classified as major. The "Major / Other" filters appear once one temple is ticked.',
        condition: (data) => data?.category === 'temple',
      },
    },
    {
      name: 'sortOrder',
      type: 'number',
      defaultValue: 100,
      admin: { position: 'sidebar', description: 'Lower numbers appear first.' },
    },
    // Layout only (unnamed tabs keep every field where it is in the database).
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Details',
          fields: [
            {
              name: 'summary',
              type: 'textarea',
              localized: true,
              maxLength: 240,
              admin: { description: 'Short description for cards.' },
            },
            { name: 'description', type: 'richText', localized: true },
          ],
        },
        {
          label: 'Photos',
          fields: [
            {
              name: 'images',
              type: 'upload',
              relationTo: 'media',
              hasMany: true,
              admin: { description: 'Use genuine Nirna photographs only.' },
            },
          ],
        },
        {
          label: 'History & festivals',
          fields: [
            verifiedSection('history', 'History'),
            verifiedSection('significance', 'Religious / cultural significance'),
            verifiedSection('festivals', 'Festivals'),
          ],
        },
        {
          label: 'Location & contact',
          fields: [
            {
              name: 'locality',
              type: 'text',
              localized: true,
              admin: {
                description:
                  'Area of the village (used by the "By location" filter), e.g. "Main Road".',
              },
            },
            { name: 'address', type: 'textarea', localized: true },
            {
              name: 'contact',
              type: 'group',
              label: 'Public contact (verified only)',
              admin: {
                description: 'Only contact details the temple / owner has agreed to publish.',
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'phone', type: 'text', admin: { width: '50%' } },
                    { name: 'email', type: 'email', admin: { width: '50%' } },
                  ],
                },
              ],
            },
            coordinateFields(),
          ],
        },
        { label: 'SEO', fields: [seoFields] },
      ],
    },
    verificationFields,
    {
      name: 'lastReviewed',
      type: 'date',
      admin: {
        position: 'sidebar',
        date: { pickerAppearance: 'dayOnly' },
        description: 'When this entry was last checked for accuracy.',
      },
    },
    assignedToField,
  ],
})
