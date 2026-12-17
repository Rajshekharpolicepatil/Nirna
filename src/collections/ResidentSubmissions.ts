import type { CollectionConfig, FieldAccess, Where } from 'payload'

import { superAdminFieldOnly } from '@/access'
import { adminAccountsOnly } from '@/access/fieldRead'
import { hiddenUnlessAnyModule } from '@/access/permissions'
import { residentActionOf, submissionAccess } from '@/access/submissions'
import { afterSubmissionChange, afterSubmissionDelete, prepareSubmission } from '@/hooks/residentSubmissions'
import {
  LIMITS,
  PRIORITIES,
  PROJECT_ISSUE_TYPES,
  REJECTION_REASONS,
  SUBMISSION_KINDS,
  SUBMISSION_MODULES,
  SUBMISSION_STATUSES,
} from '@/lib/residentServices/workflow'
import { startsLikeFormula } from '@/utilities/accountForms'

/**
 * Resident Submissions (Phase 2): Panchayat feedback, development project suggestions and
 * complaints in ONE collection, told apart by `kind`. Residents send them from the Resident
 * Dashboard; the Super Admin and permitted Panchayat Staff handle them here. The conversation and
 * status history live in Submission Updates (shown below each record).
 *
 * What the resident wrote is never changed afterwards — by anyone. Staff-only fields (assignment,
 * priority, deadlines) are invisible to residents and the public, even through the API.
 */

/** Set once when the record is created; nobody edits it afterwards. */
const fixed = { update: () => false }
/** Never sent to residents or the public (admin accounts only); changed only by permitted staff. */
const staffOnly = { read: adminAccountsOnly, update: adminAccountsOnly }
/** Written only by the server. */
const serverOnly = { create: () => false, update: () => false }
/** The resident's rating, only through the website's "rate" action. */
const ratingAccess: { update: FieldAccess } = { update: ({ req }) => residentActionOf(req) === 'rate' }

const text = (min: number, max: number, what: string) => (value: unknown) => {
  const v = typeof value === 'string' ? value.trim() : ''
  if (v.length < min) return `The ${what} is too short.`
  if (v.length > max) return `Keep the ${what} under ${max} characters.`
  if (startsLikeFormula(v)) return `The ${what} cannot start with = + - or @.`
  return true
}
const isKind = (...kinds: string[]) => (data: Record<string, unknown> | undefined) => kinds.includes(String(data?.kind))

export const ResidentSubmissions: CollectionConfig = {
  slug: 'resident-submissions',
  labels: { singular: 'Resident submission', plural: 'Resident submissions' },
  admin: {
    group: 'Residents',
    hidden: hiddenUnlessAnyModule(SUBMISSION_MODULES),
    useAsTitle: 'reference',
    defaultColumns: ['reference', 'kind', 'title', 'status', 'createdAt', 'lastResponseAt'],
    listSearchableFields: ['reference', 'title'],
    description:
      'Feedback, project suggestions and complaints sent by residents. Replies and internal notes are added in the history below each record.',
  },
  // Saved list views (New, Under review, Assigned…), created by the Super Admin.
  enableQueryPresets: true,
  defaultSort: '-createdAt',
  access: submissionAccess,
  hooks: {
    beforeChange: [prepareSubmission],
    afterChange: [afterSubmissionChange],
    afterDelete: [afterSubmissionDelete],
  },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'reference',
          type: 'text',
          unique: true,
          index: true,
          access: serverOnly,
          admin: { width: '34%', readOnly: true, description: 'Quoted by the resident, e.g. CP-2026-000123.' },
        },
        {
          name: 'kind',
          type: 'select',
          required: true,
          index: true,
          options: SUBMISSION_KINDS.map(({ label, value }) => ({ label, value })),
          access: fixed,
          admin: { width: '33%' },
        },
        {
          name: 'status',
          type: 'select',
          required: true,
          defaultValue: 'submitted',
          index: true,
          options: [...SUBMISSION_STATUSES],
          admin: { width: '33%', description: 'Only the allowed next steps are accepted.' },
        },
      ],
    },
    // Layout only (unnamed tabs keep every field where it is in the database).
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Submission',
          fields: [
            {
              name: 'resident',
              type: 'relationship',
              relationTo: 'residents',
              // Required when it is sent (the server sets it from the sign-in); empty only once the record
              // is anonymised (Phase 2, Stage 2.7).
              index: true,
              access: fixed,
              admin: {
                readOnly: true,
                description: 'Set from the resident’s own sign-in; never changes. Empty (Deleted resident) once the record is anonymised.',
              },
            },
            {
              name: 'title',
              type: 'text',
              required: true,
              maxLength: LIMITS.title.max,
              access: fixed,
              validate: text(LIMITS.title.min, LIMITS.title.max, 'title'),
            },
            {
              name: 'description',
              type: 'textarea',
              required: true,
              maxLength: LIMITS.description.max,
              access: fixed,
              validate: text(LIMITS.description.min, LIMITS.description.max, 'description'),
            },
            {
              name: 'category',
              type: 'relationship',
              relationTo: 'complaint-categories',
              index: true,
              // Staff may correct the category (it can route the complaint); residents cannot.
              access: { update: adminAccountsOnly },
              filterOptions: ({ data }): Where => ({
                and: [{ status: { equals: 'active' } }, { usedFor: { in: [data?.kind === 'panchayat_feedback' ? 'feedback' : 'complaint'] } }],
              }),
              admin: { condition: isKind('panchayat_feedback', 'complaint') },
            },
            {
              type: 'row',
              admin: { condition: isKind('project_suggestion') },
              fields: [
                {
                  name: 'projectName',
                  label: 'Project',
                  type: 'text',
                  maxLength: LIMITS.projectName.max,
                  access: fixed,
                  admin: { width: '40%', description: 'As named by the resident (Development Projects module not built yet).' },
                  validate: (value: unknown, { siblingData }: { siblingData?: Record<string, unknown> }) =>
                    siblingData?.kind !== 'project_suggestion' || !value ? true : text(LIMITS.projectName.min, LIMITS.projectName.max, 'project name')(value),
                },
                { name: 'projectPlace', label: 'Place', type: 'text', maxLength: LIMITS.projectPlace.max, access: fixed, admin: { width: '30%' } },
                {
                  name: 'issueType',
                  label: 'About',
                  type: 'select',
                  options: [...PROJECT_ISSUE_TYPES],
                  access: fixed,
                  admin: { width: '30%' },
                },
              ],
            },
            // --- Rejection (shown to the resident) ----------------------------------------------------------
            {
              type: 'row',
              admin: { condition: (data) => data?.status === 'rejected' },
              fields: [
                {
                  name: 'rejectionReason',
                  type: 'select',
                  options: [...REJECTION_REASONS],
                  access: { update: adminAccountsOnly },
                  admin: { width: '40%', description: 'Negative criticism is never a reason to reject.' },
                },
                {
                  name: 'rejectionNote',
                  type: 'textarea',
                  maxLength: LIMITS.reason.max,
                  access: { update: adminAccountsOnly },
                  admin: { width: '60%', description: 'Shown to the resident.' },
                },
              ],
            },
          ],
        },
        {
          label: 'Handling',
          admin: { description: 'Staff only: never shown to the resident.' },
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'assignedDepartment',
                  type: 'relationship',
                  relationTo: 'departments',
                  index: true,
                  access: staffOnly,
                  admin: { width: '50%' },
                },
                {
                  // A named person is chosen by the Super Admin (staff cannot read the staff list, which
                  // protects other accounts); staff assign to a department. Same rule as other modules.
                  name: 'assignedTo',
                  type: 'relationship',
                  relationTo: 'users',
                  index: true,
                  access: { read: adminAccountsOnly, update: superAdminFieldOnly },
                  filterOptions: { and: [{ role: { in: ['staff', 'super-admin'] } }, { accountStatus: { equals: 'active' } }] },
                  admin: { width: '50%', description: 'Set by the Super Admin.' },
                },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'priority',
                  type: 'select',
                  options: [...PRIORITIES],
                  access: staffOnly,
                  admin: { width: '34%', condition: isKind('complaint') },
                },
                {
                  name: 'responseDueAt',
                  label: 'Respond by',
                  type: 'date',
                  access: staffOnly,
                  admin: { width: '33%', condition: isKind('complaint') },
                },
                {
                  name: 'resolutionDueAt',
                  label: 'Resolve by',
                  type: 'date',
                  access: staffOnly,
                  admin: { width: '33%', condition: isKind('complaint') },
                },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'overdue',
                  type: 'checkbox',
                  defaultValue: false,
                  index: true,
                  access: { read: adminAccountsOnly, ...serverOnly },
                  admin: { width: '34%', readOnly: true, description: 'Set by the daily check.' },
                },
                {
                  name: 'reopenCount',
                  label: 'Times reopened',
                  type: 'number',
                  defaultValue: 0,
                  access: { read: adminAccountsOnly, ...serverOnly },
                  admin: { width: '33%', readOnly: true, condition: isKind('complaint') },
                },
              ],
            },
            // --- Dates (server) -----------------------------------------------------------------------------
            {
              type: 'row',
              fields: [
                { name: 'lastResponseAt', label: 'Last reply', type: 'date', access: serverOnly, admin: { width: '34%', readOnly: true } },
                { name: 'resolvedAt', type: 'date', access: serverOnly, admin: { width: '33%', readOnly: true } },
                { name: 'closedAt', type: 'date', access: serverOnly, admin: { width: '33%', readOnly: true } },
              ],
            },
          ],
        },
        {
          label: 'Rating & history',
          fields: [
            // --- The resident's view of the resolution (complaints) ------------------------------------------
            {
              type: 'collapsible',
              label: 'Resident’s rating',
              admin: { condition: isKind('complaint') },
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'rating', type: 'number', min: 1, max: 5, access: ratingAccess, admin: { width: '30%', readOnly: true } },
                    {
                      name: 'outcome',
                      type: 'select',
                      options: [
                        { label: 'Fully resolved', value: 'fully' },
                        { label: 'Partially resolved', value: 'partially' },
                        { label: 'Not resolved', value: 'not' },
                      ],
                      access: ratingAccess,
                      admin: { width: '70%', readOnly: true },
                    },
                  ],
                },
                { name: 'ratingComment', type: 'textarea', maxLength: LIMITS.ratingComment.max, access: ratingAccess, admin: { readOnly: true } },
              ],
            },
            {
              // The conversation and status history (Submission Updates). Each person sees only what their
              // access allows: residents never see internal notes or assignment entries.
              name: 'updates',
              label: 'History',
              type: 'join',
              collection: 'submission-updates',
              on: 'submission',
              defaultSort: 'createdAt',
              defaultLimit: 50,
              admin: { defaultColumns: ['createdAt', 'type', 'authorLabel', 'message'] },
            },
          ],
        },
      ],
    },
    {
      name: 'language',
      label: 'Sent in',
      type: 'select',
      options: [
        { label: 'Kannada', value: 'kn' },
        { label: 'English', value: 'en' },
      ],
      access: fixed,
      admin: { position: 'sidebar', readOnly: true },
    },
    {
      // Phase 2, Stage 2.7: set when the resident's words and link were removed — their account
      // was deleted, or the retention period after closing passed. Kind, category, status, dates,
      // reference, department, rating and outcome stay for the Panchayat's statistics.
      name: 'anonymisedAt',
      label: 'Anonymised on',
      type: 'date',
      index: true,
      access: serverOnly,
      admin: {
        position: 'sidebar',
        readOnly: true,
        condition: (data) => Boolean(data?.anonymisedAt),
        description: 'Deleted resident: the resident’s own words were removed. Staff replies and notes are kept.',
      },
    },
    {
      // One-way hash of the sender's network address (rate limits only; the address is not kept).
      name: 'senderHash',
      type: 'text',
      index: true,
      access: { read: () => false, create: () => false, update: () => false },
      admin: { hidden: true },
    },
  ],
}
