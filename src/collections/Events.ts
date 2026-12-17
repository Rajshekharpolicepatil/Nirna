import type { CollectionConfig } from 'payload'
import {
  assignedToField,
  hiddenUnlessModule,
  moduleAccess,
  publishGuard,
} from '@/access/permissions'

import { seoFields, slugField } from '@/fields'
import { auditRecord } from '@/hooks/auditTrail'
import { revalidateHooks } from '@/hooks/revalidateSite'
import { previewAdmin } from '@/utilities/generatePreviewPath'
import { notExpired } from '@/lib/content/notExpired'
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
  // The public sees published events until their "Expires on" moment.
  access: moduleAccess('events', { publicAlso: notExpired }),
  fields: [
    { name: 'name', type: 'text', required: true, localized: true },
    slugField('name'),
    // Layout only (unnamed tabs keep every field where it is in the database).
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Details',
          fields: [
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
                  admin: { width: '50%', date: { pickerAppearance: 'dayAndTime' } },
                  validate: (value: unknown, { data }: { data: Record<string, unknown> }) => {
                    if (!value || !data?.startDate) return true
                    return new Date(value as string) >= new Date(data.startDate as string)
                      ? true
                      : 'End date must be on or after the start date.'
                  },
                },
              ],
            },
            { name: 'location', type: 'text', localized: true },
            {
              name: 'place',
              type: 'relationship',
              relationTo: 'places',
              admin: { description: 'Optional: the Place where it happens.' },
            },
          ],
        },
        {
          label: 'Description',
          fields: [{ name: 'description', type: 'richText', localized: true }],
        },
        {
          label: 'Photos',
          fields: [{ name: 'images', type: 'upload', relationTo: 'media', hasMany: true }],
        },
        { label: 'SEO', fields: [seoFields] },
      ],
    },
    {
      // Content expiry (December 2026): optional, like Village Updates (lib/content/expiry.ts).
      name: 'expiresAt',
      label: 'Expires on',
      type: 'date',
      index: true,
      admin: {
        position: 'sidebar',
        date: {
          pickerAppearance: 'dayAndTime',
          timeIntervals: 15,
          displayFormat: 'd MMM yyyy, h:mm a',
        },
        description:
          'Optional. At this date and time it leaves the website; the next morning (6 AM) it moves to the Trash, deleted for good 30 days later. Empty = stays, also after the event has ended.',
      },
    },
    assignedToField,
  ],
})
