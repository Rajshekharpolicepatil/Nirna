import type { CollectionConfig } from 'payload'
import { hiddenUnlessSuperAdmin } from '@/access/roles'

import { superAdminOnly } from '@/access'
import { auditSuggestionReview } from '@/hooks/auditTrail'

/** Where a suggestion was sent from (the Places section of the form). */
export const submissionSections = [
  { label: 'Temples', value: 'temples' },
  { label: 'Education', value: 'education' },
  { label: 'Healthcare', value: 'healthcare' },
  { label: 'Other facilities', value: 'facilities' },
  { label: 'Other', value: 'other' },
] as const

export type SubmissionSection = (typeof submissionSections)[number]['value']

/**
 * Visitor suggestions: a missing place or a correction (requirements: "Suggest a Temple /
 * Institution"). PRIVATE — only the Super Admin can read or change them, and nothing here is
 * ever shown on the website. Visitors add entries only through the checked server action
 * (`actions/suggest.ts`); the REST / GraphQL API refuses public creates.
 */
export const ContentSubmissions: CollectionConfig = {
  slug: 'content-submissions',
  labels: { singular: 'Suggestion', plural: 'Suggestions' },
  admin: {
    group: 'Moderation',
    hidden: hiddenUnlessSuperAdmin,
    useAsTitle: 'placeName',
    defaultColumns: ['placeName', 'kind', 'section', 'status', 'createdAt'],
    description:
      'Suggestions from visitors. Private: never published automatically. Check the details, then add or correct the real entry yourself.',
  },
  access: {
    read: superAdminOnly,
    create: superAdminOnly,
    update: superAdminOnly,
    delete: superAdminOnly,
  },
  // Phase 2, Stage 2.6: the office's review (status, internal notes) is recorded in the audit trail.
  hooks: { afterChange: [auditSuggestionReview] },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'kind',
          type: 'select',
          required: true,
          defaultValue: 'new',
          options: [
            { label: 'Missing place', value: 'new' },
            { label: 'Correction / update', value: 'correction' },
          ],
          admin: { width: '33%' },
        },
        {
          name: 'section',
          type: 'select',
          required: true,
          options: [...submissionSections],
          admin: { width: '33%' },
        },
        {
          name: 'language',
          type: 'select',
          options: [
            { label: 'Kannada', value: 'kn' },
            { label: 'English', value: 'en' },
          ],
          admin: { width: '34%', description: 'Website language the visitor used.' },
        },
      ],
    },
    { name: 'placeName', type: 'text', required: true, maxLength: 120 },
    { name: 'location', type: 'text', maxLength: 200 },
    { name: 'details', type: 'textarea', required: true, maxLength: 2000 },
    {
      name: 'pageUrl',
      type: 'text',
      maxLength: 300,
      admin: { description: 'Page the visitor was on.' },
    },
    {
      type: 'collapsible',
      label: 'Submitted by (private)',
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'submitterName', type: 'text', maxLength: 80, admin: { width: '50%' } },
            {
              name: 'contact',
              type: 'text',
              maxLength: 120,
              admin: { width: '50%', description: 'Phone or email for follow-up (optional).' },
            },
          ],
        },
      ],
    },
    {
      // Phase 2: a signed-in resident's suggestion is linked to their account (from the session,
      // never from the form) so it appears in their My Submissions. Anonymous ones stay unlinked.
      name: 'resident',
      type: 'relationship',
      relationTo: 'residents',
      index: true,
      access: { create: () => false, update: () => false },
      admin: { position: 'sidebar', readOnly: true, description: 'Set when a signed-in resident sent it.' },
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'new',
      options: [
        { label: 'New', value: 'new' },
        { label: 'In review', value: 'in-review' },
        { label: 'Accepted (entry added/updated)', value: 'accepted' },
        { label: 'Rejected', value: 'rejected' },
      ],
      admin: { position: 'sidebar' },
    },
    {
      name: 'adminNotes',
      type: 'textarea',
      admin: { position: 'sidebar', description: 'Internal notes; never shown to the visitor.' },
    },
    {
      name: 'senderHash',
      type: 'text',
      index: true,
      admin: {
        position: 'sidebar',
        readOnly: true,
        description:
          'One-way fingerprint of the sender’s network address, used only to limit repeated submissions. The address itself is not stored.',
      },
    },
  ],
}
