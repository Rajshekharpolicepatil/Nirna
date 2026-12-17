import { APIError, type Access, type CollectionConfig, type Where } from 'payload'

import { can, hiddenUnlessAnyModule, isTrashing, scopeThrough, staffAccess } from '@/access/permissions'
import { isSuperAdmin } from '@/access/roles'
import { auditRecord } from '@/hooks/auditTrail'

/**
 * Private documents (Phase 3, decision D1): sanction orders, estimates, bills, completion reports…
 * Stored in PRIVATE storage (storage/privateDocuments.ts) and only ever served through Payload's
 * access-checked file route — never from a public link.
 *
 * Each document belongs to ONE record: a development project, a financial entry (Stage 3.3) or a
 * meeting (Stage 3.4).
 *
 * Who may open a document:
 * - the Super Admin: all;
 * - staff with Development projects → View: those of the projects in their scope;
 * - staff with Finance → View: those of financial entries;
 * - staff with Meetings → View: those of the meetings in their scope;
 * - everyone else: only documents marked Public whose project is published / entry is approved /
 *   meeting is published (minutes documents: once the minutes are approved too).
 */
const MODULE = 'development-projects' as const
const FINANCE = 'finance' as const
const MEETINGS = 'meetings' as const
const MAX_BYTES = 4 * 1024 * 1024 // server uploads on Vercel are limited to 4.5 MB

/** A scope filter on the project, written for this collection (`project.<field>`). */
const via = (parent: 'project' | 'meeting') => (where: Where | boolean): Where | boolean => scopeThrough(where, parent)
const viaProject = via('project')
const viaMeeting = via('meeting')

const PUBLIC_DOCS: Where = {
  and: [
    { visibility: { equals: 'public' } },
    {
      or: [
        { 'project._status': { equals: 'published' } },
        { 'transaction.approvalStatus': { equals: 'approved' } },
        // Meeting papers: once the meeting is published; the minutes only once approved (D9).
        {
          and: [
            { 'meeting._status': { equals: 'published' } },
            { or: [{ kind: { not_equals: 'minutes' } }, { 'meeting.minutesStatus': { equals: 'approved' } }] },
          ],
        },
      ],
    },
  ],
}
const PROJECT_DOCS: Where = { project: { exists: true } }
const FINANCE_DOCS: Where = { transaction: { exists: true } }
const MEETING_DOCS: Where = { meeting: { exists: true } }

/** Staff filters, one per module the person works in; false = none. */
function staffDocs(user: unknown, actions: ('view' | 'create' | 'edit' | 'delete')[]): Where | boolean {
  const parts: Where[] = []
  const projects = viaProject(staffAccess(user, MODULE, ...actions))
  if (projects !== false) parts.push(projects === true ? PROJECT_DOCS : { and: [PROJECT_DOCS, projects] })
  if (actions.some((a) => can(user, FINANCE, a))) parts.push(FINANCE_DOCS)
  const meetings = viaMeeting(staffAccess(user, MEETINGS, ...actions))
  if (meetings !== false) parts.push(meetings === true ? MEETING_DOCS : { and: [MEETING_DOCS, meetings] })
  return parts.length ? (parts.length === 1 ? parts[0]! : { or: parts }) : false
}

const read: Access = ({ req }) => {
  if (isSuperAdmin(req.user)) return true
  const staff = staffDocs(req.user, ['view'])
  return staff === false ? PUBLIC_DOCS : { or: [PUBLIC_DOCS, staff as Where] }
}

const audit = auditRecord('development-projects', 'documents', 'title')

export const Documents: CollectionConfig = {
  slug: 'documents',
  labels: { singular: 'Document', plural: 'Documents' },
  admin: {
    group: 'Panchayat & Development',
    // Shown with any switch in these modules, like every other screen; what is listed is still
    // decided by `read` (without View: public documents only).
    hidden: hiddenUnlessAnyModule([MODULE, FINANCE, MEETINGS]),
    useAsTitle: 'title',
    defaultColumns: ['title', 'kind', 'visibility', 'project', 'transaction', 'meeting', 'updatedAt'],
    description: 'Private files for development projects, financial entries and meetings. Public ones are shown only once their project / meeting is published or their entry approved.',
  },
  access: {
    read,
    create: (({ req }) => (['create', 'edit'] as const).some((a) => [MODULE, FINANCE, MEETINGS].some((m) => can(req.user, m, a)))) as Access,
    // Moving a document to the Trash is an update in Payload: it needs Delete, not Edit.
    update: (({ req, data }) =>
      isSuperAdmin(req.user) ? true : staffDocs(req.user, isTrashing(data) ? ['delete'] : ['edit'])) as Access,
    // Trash (spec §5): staff with Delete move documents to the Trash; restoring and deleting
    // permanently (which also removes the file) are for the Super Admin.
    delete: (({ req, data }) =>
      isSuperAdmin(req.user) ? true : isTrashing(data) ? staffDocs(req.user, ['delete']) : false) as Access,
  },
  trash: true,
  upload: {
    mimeTypes: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
    // Never kept by browsers or shared caches: who may open a document can change (e.g. a project
    // unpublished). Applies to every file response, online (private store) and local alike.
    modifyResponseHeaders: ({ headers }) => {
      headers.set('Cache-Control', 'private, no-store')
      headers.set('X-Content-Type-Options', 'nosniff')
      return headers
    },
  },
  hooks: {
    beforeChange: [
      async ({ data, operation, originalDoc, req }) => {
        // Trash: restoring is for the Super Admin; moving to / from the Trash changes nothing else,
        // so the attach rules below (which are about adding a file) do not apply.
        const trashing = Boolean(data.deletedAt) && !originalDoc?.deletedAt
        const restoring = Boolean(originalDoc?.deletedAt) && data.deletedAt === null
        if (restoring && req.user && !isSuperAdmin(req.user)) {
          throw new APIError('Only the Super Admin can restore documents from the Trash.', 403, undefined, true)
        }
        if (operation === 'update' && (trashing || restoring)) {
          const others = Object.keys(data).filter(
            // `url` / `thumbnailURL`: worked out by Payload when reading, not stored.
            (k) => !['deletedAt', 'updatedAt', 'url', 'thumbnailURL'].includes(k) && JSON.stringify(data[k] ?? null) !== JSON.stringify(originalDoc?.[k] ?? null),
          )
          if (others.length && req.user && !isSuperAdmin(req.user)) {
            throw new APIError('You can move this document to the Trash, but not change it at the same time.', 403, undefined, true)
          }
          if (!others.length) return data
        }
        if (req.file && req.file.size > MAX_BYTES) {
          throw new APIError('Files can be at most 4 MB. Please reduce the PDF or photo size.', 413, undefined, true)
        }
        // Exactly one owner: a project, a financial entry or a meeting.
        const projectId = typeof data.project === 'object' && data.project ? data.project.id : data.project
        const transactionId = typeof data.transaction === 'object' && data.transaction ? data.transaction.id : data.transaction
        const meetingId = typeof data.meeting === 'object' && data.meeting ? data.meeting.id : data.meeting
        if (operation === 'create' && [projectId, transactionId, meetingId].filter(Boolean).length !== 1) {
          throw new APIError('Attach the document to one project, one financial entry OR one meeting.', 400, undefined, true)
        }
        // Meeting papers: staff within their own Meetings scope.
        if (meetingId && req.user && !isSuperAdmin(req.user)) {
          const scope = staffAccess(req.user, MEETINGS, 'create', 'edit')
          const ok =
            scope !== false &&
            (await req.payload.count({
              collection: 'meetings',
              where: scope === true ? { id: { equals: meetingId } } : { and: [{ id: { equals: meetingId } }, scope] },
              overrideAccess: true,
              req,
            })).totalDocs > 0
          if (!ok) throw new APIError('You can only add documents to meetings you work on.', 403, undefined, true)
        }
        // Bills of financial entries: Finance staff, and not once the entry is approved (locked, D3).
        if (transactionId && req.user && !isSuperAdmin(req.user)) {
          if (!can(req.user, FINANCE, 'create') && !can(req.user, FINANCE, 'edit')) {
            throw new APIError('You cannot add documents to financial entries.', 403, undefined, true)
          }
          const entry = await req.payload.findByID({ collection: 'fund-transactions', id: transactionId, depth: 0, overrideAccess: true, req, disableErrors: true })
          if (!entry || entry.approvalStatus === 'approved') throw new APIError('This financial entry is approved and locked.', 403, undefined, true)
        }
        // Staff may attach documents only to projects within their own scope.
        if (projectId && req.user && !isSuperAdmin(req.user)) {
          const scope = staffAccess(req.user, MODULE, 'create', 'edit')
          const ok =
            scope !== false &&
            (await req.payload.count({
              collection: 'development-projects',
              where: scope === true ? { id: { equals: projectId } } : { and: [{ id: { equals: projectId } }, scope] },
              overrideAccess: true,
              req,
            })).totalDocs > 0
          if (!ok) throw new APIError('You can only add documents to projects you work on.', 403, undefined, true)
        }
        // Recorded by the server, never typed.
        if (operation === 'create' && req.user) data.uploadedBy = req.user.id
        return data
      },
    ],
    afterChange: [audit.afterChange],
    afterDelete: [audit.afterDelete],
  },
  fields: [
    { name: 'title', type: 'text', required: true, localized: true, maxLength: 200 },
    {
      type: 'row',
      fields: [
        {
          name: 'kind',
          type: 'select',
          required: true,
          defaultValue: 'other',
          options: [
            { label: 'Sanction / approval order', value: 'sanction' },
            { label: 'Estimate', value: 'estimate' },
            { label: 'Work order', value: 'work_order' },
            { label: 'Bill / invoice', value: 'bill' },
            { label: 'Progress report', value: 'progress_report' },
            { label: 'Completion report', value: 'completion_report' },
            { label: 'Meeting notice / agenda', value: 'meeting_notice' },
            { label: 'Meeting minutes (public once approved)', value: 'minutes' },
            { label: 'Other', value: 'other' },
          ],
          admin: { width: '50%' },
        },
        {
          name: 'visibility',
          type: 'select',
          required: true,
          defaultValue: 'internal',
          options: [
            { label: 'Internal (staff only)', value: 'internal' },
            { label: 'Public (once the project is published)', value: 'public' },
          ],
          admin: { width: '50%' },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'project',
          type: 'relationship',
          relationTo: 'development-projects',
          index: true,
          admin: { width: '50%', description: 'A project this document belongs to (public only once the project is published)…' },
        },
        {
          name: 'transaction',
          label: 'Financial entry',
          type: 'relationship',
          relationTo: 'fund-transactions',
          index: true,
          admin: { width: '50%', description: '…or a financial entry (public only once it is approved).' },
        },
      ],
    },
    {
      name: 'meeting',
      type: 'relationship',
      relationTo: 'meetings',
      index: true,
      admin: { description: '…or a meeting (public once the meeting is published; minutes only once approved).' },
    },
    {
      name: 'uploadedBy',
      type: 'relationship',
      relationTo: 'users',
      access: { read: ({ req }) => isSuperAdmin(req.user) || can(req.user, MODULE, 'view') || can(req.user, FINANCE, 'view') || can(req.user, MEETINGS, 'view'), create: () => false, update: () => false },
      admin: { position: 'sidebar', readOnly: true },
    },
  ],
}
