import { APIError, type Access, type CollectionConfig, type Where } from 'payload'

import { can, staffAccess } from '@/access/permissions'
import { isSuperAdmin } from '@/access/roles'
import { auditRecord } from '@/hooks/auditTrail'

/**
 * Private documents (Phase 3, decision D1): sanction orders, estimates, bills, completion reports…
 * Stored in PRIVATE storage (storage/privateDocuments.ts) and only ever served through Payload's
 * access-checked file route — never from a public link.
 *
 * Who may open a document:
 * - the Super Admin: all;
 * - staff with Development projects → View: those of the projects in their scope;
 * - everyone else: only documents marked Public whose project is published.
 */
const MODULE = 'development-projects' as const
const MAX_BYTES = 4 * 1024 * 1024 // server uploads on Vercel are limited to 4.5 MB

/** A scope filter on the project, written for this collection (`project.<field>`). */
const viaProject = (where: Where | boolean): Where | boolean =>
  typeof where === 'boolean' ? where : (Object.fromEntries(Object.entries(where).map(([k, v]) => [`project.${k}`, v])) as Where)

const PUBLIC_DOCS: Where = { and: [{ visibility: { equals: 'public' } }, { 'project._status': { equals: 'published' } }] }

const read: Access = ({ req }) => {
  if (isSuperAdmin(req.user)) return true
  const staff = viaProject(staffAccess(req.user, MODULE, 'view'))
  if (staff === false) return PUBLIC_DOCS
  return staff === true ? true : { or: [PUBLIC_DOCS, staff] }
}

const audit = auditRecord('development-projects', 'documents', 'title')

export const Documents: CollectionConfig = {
  slug: 'documents',
  labels: { singular: 'Document', plural: 'Documents' },
  admin: {
    group: 'Panchayat & Development',
    hidden: ({ user }) => !can(user, MODULE, 'view'),
    useAsTitle: 'title',
    defaultColumns: ['title', 'kind', 'visibility', 'project', 'updatedAt'],
    description: 'Private files for development projects. Public ones are shown only once their project is published.',
  },
  access: {
    read,
    create: (({ req }) => can(req.user, MODULE, 'create') || can(req.user, MODULE, 'edit')) as Access,
    update: (({ req }) => viaProject(staffAccess(req.user, MODULE, 'edit'))) as Access,
    delete: (({ req }) => viaProject(staffAccess(req.user, MODULE, 'delete'))) as Access,
  },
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
      async ({ data, operation, req }) => {
        if (req.file && req.file.size > MAX_BYTES) {
          throw new APIError('Files can be at most 4 MB. Please reduce the PDF or photo size.', 413, undefined, true)
        }
        // Staff may attach documents only to projects within their own scope.
        const projectId = typeof data.project === 'object' && data.project ? data.project.id : data.project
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
      name: 'project',
      type: 'relationship',
      relationTo: 'development-projects',
      required: true,
      index: true,
      admin: { description: 'The project this document belongs to (its visibility follows the project).' },
    },
    {
      name: 'uploadedBy',
      type: 'relationship',
      relationTo: 'users',
      access: { read: ({ req }) => isSuperAdmin(req.user) || can(req.user, MODULE, 'view'), create: () => false, update: () => false },
      admin: { position: 'sidebar', readOnly: true },
    },
  ],
}
