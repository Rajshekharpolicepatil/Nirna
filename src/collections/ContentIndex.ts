import type { CollectionConfig } from 'payload'

import { superAdminOnly } from '@/access'
import { hiddenUnlessSuperAdmin } from '@/access/roles'
import { CONTENT_COLLECTIONS, CONTENT_STATES } from '@/lib/content/registry'

const never = () => false

/**
 * Content Management (spec §4): one row per piece of website content, kept up to date by the
 * content collections' own hooks (hooks/contentIndex.ts), so the Super Admin sees everything
 * waiting for review — and every draft, change request and published page — in ONE native list.
 * Pending review comes first by default. Each row opens the real record, where publishing,
 * requesting changes and the Trash happen. Read-only: nobody edits these rows by hand.
 */
export const ContentIndex: CollectionConfig = {
  slug: 'content-index',
  labels: { singular: 'Content item', plural: 'Content Management' },
  admin: {
    group: 'Content',
    hidden: hiddenUnlessSuperAdmin,
    useAsTitle: 'title',
    defaultColumns: ['title', 'contentType', 'state', 'isLive', 'submittedBy', 'lastChangedAt'],
    listSearchableFields: ['title'],
    groupBy: true,
    description:
      'All website content in one place. “Pending review” comes first. Open an item to publish it, request changes or move it to the Trash.',
    disableCopyToLocale: true,
  },
  enableQueryPresets: true,
  // Pending review first, then changes requested, drafts, published, Trash; newest first within each.
  defaultSort: ['stateOrder', '-lastChangedAt'],
  access: { read: superAdminOnly, create: never, update: never, delete: never },
  fields: [
    { name: 'title', type: 'text', admin: { readOnly: true } },
    {
      name: 'contentType',
      label: 'Type',
      type: 'select',
      index: true,
      options: CONTENT_COLLECTIONS.map((c) => ({ label: c.label, value: c.slug })),
      admin: { readOnly: true },
    },
    {
      name: 'doc',
      label: 'Open',
      type: 'relationship',
      relationTo: CONTENT_COLLECTIONS.map((c) => c.slug),
      admin: { readOnly: true },
    },
    { name: 'key', type: 'text', unique: true, index: true, admin: { hidden: true } },
    {
      name: 'state',
      type: 'select',
      index: true,
      options: CONTENT_STATES.map(({ label, value }) => ({ label, value })),
      admin: { readOnly: true },
    },
    { name: 'stateOrder', type: 'number', index: true, admin: { hidden: true } },
    {
      name: 'isLive',
      label: 'Live on the website',
      type: 'checkbox',
      admin: { readOnly: true, description: 'A published version is on the website (a newer draft may be waiting).' },
    },
    { name: 'reviewNote', label: 'Changes requested', type: 'textarea', admin: { readOnly: true } },
    { name: 'submittedBy', type: 'relationship', relationTo: 'users', admin: { readOnly: true } },
    { name: 'lastChangedBy', type: 'relationship', relationTo: 'users', admin: { readOnly: true } },
    { name: 'lastChangedAt', type: 'date', index: true, admin: { readOnly: true, date: { pickerAppearance: 'dayAndTime' } } },
  ],
}
