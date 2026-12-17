import { APIError, type CollectionBeforeChangeHook, type CollectionConfig, type FieldAccess } from 'payload'

import { assignedToField, can, fieldNeeds, hiddenUnlessModule, moduleAccess, publishGuard } from '@/access/permissions'
import { isSuperAdmin } from '@/access/roles'
import { coordinateFields } from '@/fields'
import { moneyFields } from '@/fields/money'
import { notifyLinkedSuggesters } from '@/hooks/developmentNotices'
import { auditRecord } from '@/hooks/auditTrail'
import { revalidateHooks } from '@/hooks/revalidateSite'
import {
  canMoveProject,
  PROJECT_CATEGORIES,
  PROJECT_STATUSES,
  projectReference,
  type ProjectStatus,
} from '@/lib/development/projects'
import { withContentWorkflow } from '@/lib/content/workflow'

/**
 * Village development projects (Phase 3, Stage 3.2). Drafts until published; the public sees
 * published projects only, never the internal fields. Staff work per their "Development projects"
 * switches and scope (all / assigned / their department = the implementing department).
 */
const MODULE = 'development-projects' as const
const guard = publishGuard(MODULE)
const audit = auditRecord(MODULE, 'development-projects', 'title')
/** Internal fields: the Super Admin and staff who can view this module. */
const internal: FieldAccess = fieldNeeds(MODULE, 'view')
const idOf = (v: unknown) => (typeof v === 'object' && v ? (v as { id: number }).id : (v as number | undefined))

/** Status moves, completion rules and suggestion links — for every way in (admin, REST, GraphQL). */
const projectRules: CollectionBeforeChangeHook = async ({ data, originalDoc, operation, req }) => {
  const from = originalDoc?.status as ProjectStatus | undefined
  const to = (data.status ?? from) as ProjectStatus
  if (operation === 'update' && from && to !== from && !canMoveProject(from, to) && !isSuperAdmin(req.user)) {
    throw new APIError(`A project cannot move from "${from}" to "${to}".`, 400, undefined, true)
  }
  if (to === 'completed' && from !== 'completed') {
    if (!(data.actualCompletionDate ?? originalDoc?.actualCompletionDate)) {
      throw new APIError('Enter the actual completion date before marking the project completed.', 400, undefined, true)
    }
    const report = originalDoc?.id
      ? await req.payload.count({
          collection: 'documents',
          where: { and: [{ project: { equals: originalDoc.id } }, { kind: { equals: 'completion_report' } }] },
          overrideAccess: true,
          req,
        })
      : { totalDocs: 0 }
    if (!report.totalDocs) throw new APIError('Add the completion report (a document of kind "Completion report") first.', 400, undefined, true)
    data.progressPercent = 100
  }
  // Only resident PROJECT SUGGESTIONS can be linked (never complaints or feedback).
  const links = (data.linkedSuggestions ?? []) as unknown[]
  if (links.length) {
    const ids = links.map(idOf).filter(Boolean) as number[]
    const ok = await req.payload.count({
      collection: 'resident-submissions',
      where: { and: [{ id: { in: ids } }, { kind: { equals: 'project_suggestion' } }] },
      overrideAccess: true,
      req,
    })
    if (ok.totalDocs !== new Set(ids).size) throw new APIError('Only resident project suggestions can be linked.', 400, undefined, true)
  }
  return data
}

export const DevelopmentProjects: CollectionConfig = withContentWorkflow({
  slug: 'development-projects',
  labels: { singular: 'Development project', plural: 'Development projects' },
  admin: {
    group: 'Panchayat & Development',
    hidden: hiddenUnlessModule(MODULE),
    useAsTitle: 'title',
    defaultColumns: ['title', 'reference', 'status', 'category', 'financialYear', 'assignedDepartment', '_status'],
    description: 'Village development works. Drafts until published; internal fields are never shown publicly.',
  },
  versions: { drafts: true, maxPerDoc: 30 },
  enableQueryPresets: true,
  defaultSort: '-createdAt',
  access: moduleAccess(MODULE),
  hooks: {
    beforeOperation: [guard.beforeOperation],
    beforeChange: [guard.beforeChange, projectRules],
    afterChange: [...revalidateHooks.afterChange, audit.afterChange, notifyLinkedSuggesters],
    afterDelete: [...revalidateHooks.afterDelete, audit.afterDelete],
  },
  fields: [
    {
      // DP-2026-000012: worked out from the record number and year (nothing to keep in sync).
      name: 'reference',
      type: 'text',
      virtual: true,
      admin: { readOnly: true, position: 'sidebar', description: 'Set automatically after the first save.' },
      hooks: { afterRead: [({ data }) => (data?.id && data?.createdAt ? projectReference(data.id, data.createdAt) : null)] },
    },
    { name: 'title', type: 'text', required: true, localized: true, maxLength: 160 },
    // Layout only (unnamed tabs keep every field where it is in the database).
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Overview',
          fields: [
            { name: 'summary', type: 'textarea', localized: true, maxLength: 300, admin: { description: 'One or two sentences for lists and cards.' } },
            { name: 'description', type: 'richText', localized: true },
            {
              type: 'row',
              fields: [
                { name: 'category', type: 'select', required: true, options: [...PROJECT_CATEGORIES], admin: { width: '50%' } },
                {
                  name: 'status',
                  type: 'select',
                  // Its own database type: Payload's drafts field "_status" would otherwise get the same
                  // type name (enum_development_projects_status) and the two would clash.
                  enumName: 'enum_development_projects_project_status',
                  required: true,
                  defaultValue: 'proposed',
                  index: true,
                  options: [...PROJECT_STATUSES],
                  admin: { width: '50%', description: 'Proposed → Approved → In progress ⇄ On hold → Completed (or Cancelled).' },
                },
              ],
            },
            {
              name: 'progressPercent',
              label: 'Progress (%)',
              type: 'number',
              min: 0,
              max: 100,
              defaultValue: 0,
              admin: { description: 'Set to 100 automatically when the project is completed.' },
            },
          ],
        },
        {
          label: 'Money & funding',
          fields: [
            { type: 'row', fields: [...moneyFields('estimatedCost', 'Estimated cost (₹)', { width: '50%' }), ...moneyFields('approvedBudget', 'Approved budget (₹)', { width: '50%' })] },
            {
              type: 'row',
              fields: [
                { name: 'fundingSources', type: 'relationship', relationTo: 'funding-sources', hasMany: true, admin: { width: '50%' } },
                { name: 'financialYear', type: 'relationship', relationTo: 'financial-years', index: true, admin: { width: '50%' } },
              ],
            },
          ],
        },
        {
          label: 'People & dates',
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'assignedDepartment',
                  label: 'Implementing department',
                  type: 'relationship',
                  relationTo: 'departments',
                  index: true,
                  admin: { width: '50%', description: 'Staff with "My department\'s records" see the projects of their department.' },
                },
                {
                  name: 'implementingAgency',
                  label: 'Implementing agency / contractor (organisation)',
                  type: 'text',
                  localized: true,
                  maxLength: 160,
                  admin: { width: '50%', description: 'Organisation name only — published (decision D7).' },
                },
              ],
            },
            {
              name: 'agencyContact',
              label: 'Agency / contractor contact (internal)',
              type: 'textarea',
              maxLength: 500,
              access: { read: internal },
              admin: { description: 'Names of individuals, phone numbers: never shown publicly.' },
            },
            {
              type: 'row',
              fields: [
                { name: 'startDate', type: 'date', admin: { width: '33%', date: { pickerAppearance: 'dayOnly' } } },
                { name: 'expectedCompletionDate', type: 'date', admin: { width: '33%', date: { pickerAppearance: 'dayOnly' } } },
                { name: 'actualCompletionDate', type: 'date', admin: { width: '34%', date: { pickerAppearance: 'dayOnly' } } },
              ],
            },
          ],
        },
        {
          label: 'Location & photos',
          fields: [
            {
              type: 'row',
              fields: [
                { name: 'ward', type: 'text', maxLength: 60, admin: { width: '33%' } },
                { name: 'locationText', label: 'Location', type: 'text', localized: true, maxLength: 200, admin: { width: '67%' } },
              ],
            },
            { name: 'place', type: 'relationship', relationTo: 'places', admin: { description: 'Optional: a Place this project is at.' } },
            coordinateFields(),
            { name: 'coverImage', type: 'upload', relationTo: 'media', admin: { description: 'A genuine photograph of the site or work.' } },
          ],
        },
        {
          label: 'Progress & documents',
          fields: [
            {
              // The project's updates and documents, listed on the record (nothing stored here).
              name: 'progressUpdates',
              type: 'join',
              collection: 'project-updates',
              on: 'project',
              defaultSort: '-date',
            },
            { name: 'documents', type: 'join', collection: 'documents', on: 'project' },
          ],
        },
        {
          label: 'Internal',
          admin: { description: 'Never shown on the public website.' },
          fields: [
            {
              name: 'linkedSuggestions',
              label: 'Resident project suggestions this project answers',
              type: 'relationship',
              relationTo: 'resident-submissions',
              hasMany: true,
              filterOptions: { kind: { equals: 'project_suggestion' } },
              access: { read: internal, update: fieldNeeds(MODULE, 'edit'), create: (({ req }) => can(req.user, MODULE, 'create') || can(req.user, MODULE, 'edit')) as FieldAccess },
              admin: { description: 'Never published. The residents who sent them get a notice when the project is approved or completed (decision D10).' },
            },
            { name: 'internalNotes', type: 'textarea', access: { read: internal } },
          ],
        },
      ],
    },
    assignedToField,
  ],
})
