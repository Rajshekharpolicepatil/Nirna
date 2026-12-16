import type { CollectionConfig } from 'payload'
import { assignedToField, hiddenUnlessModule, moduleAccess, publishGuard } from '@/access/permissions'

import { seoFields, slugField } from '@/fields'
import { auditRecord } from '@/hooks/auditTrail'
import { revalidateHooks } from '@/hooks/revalidateSite'
import { previewAdmin } from '@/utilities/generatePreviewPath'
import { withContentWorkflow } from '@/lib/content/workflow'

/** Village events and festivals (requirements §11.8). */
const eventsGuard = publishGuard('events')
const eventsAudit = auditRecord('events', 'events', 'name')

export const Events: CollectionConfig = withContentWorkflow({
  slug: 'events',
  admin: {
    ...previewAdmin('events'),
    group: 'Content',
    hidden: hiddenUnlessModule('events'),
    useAsTitle: 'name',
    defaultColumns: ['name', 'startDate', 'endDate', '_status'],
  },
  versions: { drafts: true, maxPerDoc: 20 },
  defaultSort: '-startDate',
  hooks: {
    afterChange: [...revalidateHooks.afterChange, eventsAudit.afterChange],
    afterDelete: [...revalidateHooks.afterDelete, eventsAudit.afterDelete],
    beforeOperation: [eventsGuard.beforeOperation],
    beforeChange: [eventsGuard.beforeChange],
  },
  // Super Admin, and Panchayat Staff per their events permissions (access/permissions.ts).
  access: moduleAccess('events'),
  fields: [
    { name: 'name', type: 'text', required: true, localized: true },
    slugField('name'),
    {
      type: 'row',
      fields: [
        {
          name: 'startDate',
          type: 'date',
          required: true,
          admin: { width: '50%', date: { pickerAppearance: 'dayAndTime' } },
        },
        {
          name: 'endDate',
          type: 'date',
          admin: {
            width: '50%',
            date: { pickerAppearance: 'dayAndTime' },
            description: 'The morning after the event ends (or starts, if no end), it moves to the Trash; deleted for good 30 days later.',
          },
          validate: (value: unknown, { data }: { data: Record<string, unknown> }) => {
            if (!value || !data?.startDate) return true
            return new Date(value as string) >= new Date(data.startDate as string)
              ? true
              : 'End date must be on or after the start date.'
          },
        },
      ],
    },
    { name: 'description', type: 'richText', localized: true },
    { name: 'location', type: 'text', localized: true },
    {
      name: 'place',
      type: 'relationship',
      relationTo: 'places',
      admin: { description: 'Optional: the Place where it happens.' },
    },
    { name: 'images', type: 'upload', relationTo: 'media', hasMany: true },
    seoFields,
    assignedToField,
  ],
})
