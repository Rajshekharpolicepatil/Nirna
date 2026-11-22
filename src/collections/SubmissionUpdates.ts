import type { CollectionConfig } from 'payload'

import { adminAccountsOnly } from '@/access/fieldRead'
import { hiddenUnlessSuperAdmin } from '@/access/roles'
import { updateAccess } from '@/access/submissions'
import { afterUpdateCreate, afterUpdateDelete, prepareUpdate } from '@/hooks/residentSubmissions'
import { LIMITS, SUBMISSION_KINDS, SUBMISSION_STATUSES, UPDATE_TYPES } from '@/lib/residentServices/workflow'

/**
 * The history of a Resident Submission (Phase 2, decision D1): staff replies, the resident's
 * extra information, internal notes, status changes, assignments, reopenings, withdrawals and
 * ratings — one row each, never edited afterwards. Staff add replies and notes from the
 * submission's "History" list in the admin; everything else is written by the server.
 *
 * `visibility` is fixed by the type: internal notes and assignments are never shown to residents.
 * `resident` and `kind` are copied from the submission so access checks need no extra query.
 */
export const SubmissionUpdates: CollectionConfig = {
  slug: 'submission-updates',
  labels: { singular: 'Submission update', plural: 'Submission updates' },
  admin: {
    group: 'Resident Services',
    // Reached from each submission's History; the separate list is for the Super Admin only.
    hidden: hiddenUnlessSuperAdmin,
    useAsTitle: 'type',
    defaultColumns: ['createdAt', 'type', 'authorLabel', 'submission'],
  },
  defaultSort: '-createdAt',
  access: updateAccess,
  hooks: {
    beforeChange: [prepareUpdate],
    afterChange: [afterUpdateCreate],
    afterDelete: [afterUpdateDelete],
  },
  fields: [
    { name: 'submission', type: 'relationship', relationTo: 'resident-submissions', required: true, index: true },
    {
      name: 'type',
      type: 'select',
      required: true,
      defaultValue: 'internal_note',
      // Staff choose between a reply to the resident and an internal note; the rest are the server's.
      options: UPDATE_TYPES.map(({ label, value }) => ({ label, value })),
    },
    {
      name: 'message',
      type: 'textarea',
      maxLength: LIMITS.message.max,
      admin: { description: 'Plain text. A reply is shown to the resident; an internal note never is.' },
    },
    // --- Set by the server --------------------------------------------------------------------------
    {
      type: 'row',
      fields: [
        {
          name: 'visibility',
          type: 'select',
          options: [
            { label: 'Shown to the resident', value: 'resident' },
            { label: 'Internal', value: 'internal' },
          ],
          index: true,
          admin: { width: '34%', readOnly: true },
        },
        {
          name: 'fromStatus',
          type: 'select',
          options: [...SUBMISSION_STATUSES],
          admin: { width: '33%', readOnly: true, condition: (data) => Boolean(data?.fromStatus) },
        },
        {
          name: 'toStatus',
          type: 'select',
          options: [...SUBMISSION_STATUSES],
          admin: { width: '33%', readOnly: true, condition: (data) => Boolean(data?.toStatus) },
        },
      ],
    },
    { name: 'resident', type: 'relationship', relationTo: 'residents', index: true, admin: { hidden: true } },
    {
      name: 'kind',
      type: 'select',
      index: true,
      options: SUBMISSION_KINDS.map(({ label, value }) => ({ label, value })),
      admin: { hidden: true },
    },
    {
      type: 'row',
      fields: [
        // Staff names and emails never reach residents (their pages say "Panchayat").
        { name: 'authorUser', type: 'relationship', relationTo: 'users', access: { read: adminAccountsOnly }, admin: { width: '34%', readOnly: true } },
        { name: 'authorResident', type: 'relationship', relationTo: 'residents', admin: { width: '33%', readOnly: true } },
        { name: 'authorLabel', label: 'By', type: 'text', access: { read: adminAccountsOnly }, admin: { width: '33%', readOnly: true } },
      ],
    },
  ],
}
