import type { CollectionConfig } from 'payload'

import { superAdminOnly } from '@/access'

/**
 * One row per source per sync run (Sync History). Written only by the server's sync code;
 * nobody can edit a record through the admin or the API, and only the Super Admin can read them.
 */
export const NewsSyncLogs: CollectionConfig = {
  slug: 'news-sync-logs',
  labels: { singular: 'Sync log', plural: 'Sync history' },
  admin: {
    group: 'News',
    // December 2026: outside news is no longer fetched (Village Updates instead). Kept, not shown.
    hidden: true,
    useAsTitle: 'summary',
    components: {
      // Payload's slot above the list: "Sync now" (Super Admin).
      beforeListTable: ['/components/admin/news/SyncNowButton#SyncNowButton'],
    },
    defaultColumns: [
      'startedAt',
      'source',
      'status',
      'fetched',
      'imported',
      'published',
      'heldForReview',
    ],
  },
  defaultSort: '-startedAt',
  access: {
    read: superAdminOnly,
    create: () => false,
    update: () => false,
    delete: superAdminOnly,
  },
  fields: [
    { name: 'summary', type: 'text', admin: { readOnly: true } },
    {
      type: 'row',
      fields: [
        {
          name: 'source',
          type: 'relationship',
          relationTo: 'news-sources',
          admin: { width: '40%' },
        },
        {
          name: 'trigger',
          type: 'select',
          options: [
            { label: 'Schedule', value: 'schedule' },
            { label: 'Sync Now (manual)', value: 'manual' },
          ],
          admin: { width: '30%' },
        },
        {
          name: 'status',
          type: 'select',
          required: true,
          defaultValue: 'running',
          index: true,
          options: [
            { label: 'Running', value: 'running' },
            { label: 'Succeeded', value: 'success' },
            { label: 'Partly failed', value: 'partial' },
            { label: 'Failed', value: 'failed' },
            { label: 'Skipped (another sync was running)', value: 'skipped' },
          ],
          admin: { width: '30%' },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'startedAt',
          type: 'date',
          required: true,
          index: true,
          admin: { width: '50%', date: { pickerAppearance: 'dayAndTime' } },
        },
        {
          name: 'finishedAt',
          type: 'date',
          admin: { width: '50%', date: { pickerAppearance: 'dayAndTime' } },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'fetched', type: 'number', defaultValue: 0, admin: { width: '16%' } },
        { name: 'imported', type: 'number', defaultValue: 0, admin: { width: '16%' } },
        { name: 'duplicates', type: 'number', defaultValue: 0, admin: { width: '17%' } },
        { name: 'published', type: 'number', defaultValue: 0, admin: { width: '17%' } },
        { name: 'heldForReview', type: 'number', defaultValue: 0, admin: { width: '17%' } },
        { name: 'excluded', type: 'number', defaultValue: 0, admin: { width: '17%' } },
      ],
    },
    { name: 'errors', type: 'textarea' },
    {
      name: 'apiUsage',
      type: 'text',
      admin: { description: 'Requests used / quota information reported by the provider.' },
    },
    {
      // Overlap guard: only one "all sources" run can hold this value at a time (unique in the
      // database, so two runs starting together cannot both get it). Cleared when the run ends.
      name: 'runLock',
      type: 'text',
      unique: true,
      admin: { hidden: true },
    },
    {
      name: 'executionId',
      type: 'text',
      index: true,
      admin: {
        readOnly: true,
        description: 'Schedule run ID: a run delivered twice is handled once.',
      },
    },
    {
      name: 'lockExpiresAt',
      type: 'date',
      admin: {
        readOnly: true,
        description: 'Overlap guard: another sync may start after this time even if this one hung.',
      },
    },
  ],
}
