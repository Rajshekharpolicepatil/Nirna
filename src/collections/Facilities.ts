import type { CollectionConfig } from 'payload'
import {
  assignedToField,
  hiddenUnlessModule,
  moduleAccess,
  publishGuard,
} from '@/access/permissions'

import { coordinateFields, seoFields, slugField, verificationFields } from '@/fields'
import { auditRecord } from '@/hooks/auditTrail'
import { revalidateHooks } from '@/hooks/revalidateSite'
import { previewAdmin } from '@/utilities/generatePreviewPath'
import { withContentWorkflow } from '@/lib/content/workflow'

const facilitiesGuard = publishGuard('facilities')
const facilitiesAudit = auditRecord('facilities', 'facilities', 'name')

export const facilityCategories = [
  { label: 'Government school', value: 'government-school' },
  { label: 'Private school', value: 'private-school' },
  { label: 'College', value: 'college' },
  { label: 'Government hospital', value: 'government-hospital' },
  { label: 'Private hospital', value: 'private-hospital' },
  { label: 'Clinic', value: 'clinic' },
  { label: 'Bank', value: 'bank' },
  { label: 'Bus stop', value: 'bus-stop' },
  { label: 'Public facility', value: 'public-facility' },
  { label: 'Government office', value: 'government-office' },
  { label: 'Other important service', value: 'other-service' },
]

/** Schools, hospitals, banks, bus stop and other public facilities (requirements §11.4). */
export const Facilities: CollectionConfig = withContentWorkflow({
  slug: 'facilities',
  admin: {
    ...previewAdmin('facilities'),
    group: 'Village',
    hidden: hiddenUnlessModule('facilities'),
    useAsTitle: 'name',
    defaultColumns: ['name', 'category', 'verificationStatus', '_status'],
  },
  versions: { drafts: true, maxPerDoc: 20 },
  hooks: {
    afterChange: [...revalidateHooks.afterChange, facilitiesAudit.afterChange],
    afterDelete: [...revalidateHooks.afterDelete, facilitiesAudit.afterDelete],
    beforeOperation: [facilitiesGuard.beforeOperation],
    beforeChange: [facilitiesGuard.beforeChange],
  },
  // Super Admin, and Panchayat Staff per their facilities permissions (access/permissions.ts).
  access: moduleAccess('facilities'),
  fields: [
    { name: 'name', type: 'text', required: true, localized: true },
    slugField('name'),
    {
      name: 'category',
      type: 'select',
      required: true,
      options: facilityCategories,
      admin: { position: 'sidebar' },
    },
    {
      name: 'department',
      type: 'relationship',
      relationTo: 'departments',
      admin: { position: 'sidebar' },
    },
    {
      name: 'featured',
      type: 'checkbox',
      defaultValue: false,
      label: 'Feature on the Places overview',
      admin: {
        position: 'sidebar',
        description: 'Shown under "Featured Places" on /places once the entry is verified.',
      },
    },
    // Layout only (unnamed tabs keep every field where it is in the database).
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Details',
          fields: [
            { name: 'summary', type: 'textarea', localized: true, maxLength: 240 },
            { name: 'description', type: 'richText', localized: true },
            {
              name: 'services',
              type: 'textarea',
              localized: true,
              admin: {
                description: 'Verified services only (e.g. classes offered, OPD, emergency).',
              },
            },
            {
              name: 'programmes',
              type: 'array',
              label: 'Levels / programmes',
              labels: { singular: 'Level or programme', plural: 'Levels / programmes' },
              admin: {
                description: 'Verified only, e.g. "Classes 1–7", "PUC Science". Shown as a list.',
                condition: (data) =>
                  ['government-school', 'private-school', 'college'].includes(data?.category),
              },
              fields: [{ name: 'label', type: 'text', localized: true }],
            },
          ],
        },
        {
          label: 'Photos',
          fields: [{ name: 'images', type: 'upload', relationTo: 'media', hasMany: true }],
        },
        {
          label: 'Location & contact',
          fields: [
            {
              name: 'locality',
              type: 'text',
              localized: true,
              admin: { description: 'Area of the village (used by the "By location" filter).' },
            },
            { name: 'address', type: 'textarea', localized: true },
            {
              type: 'collapsible',
              label: 'Contact (verified only)',
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'phone', type: 'text', admin: { width: '50%' } },
                    { name: 'email', type: 'email', admin: { width: '50%' } },
                  ],
                },
                { name: 'openingHours', type: 'text', localized: true },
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
