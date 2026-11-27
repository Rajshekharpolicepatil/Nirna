import { APIError, type Access, type CollectionConfig, type Where } from 'payload'

import { can, fieldNeeds, staffAccess } from '@/access/permissions'
import { isSuperAdmin } from '@/access/roles'
import { auditRecord } from '@/hooks/auditTrail'
import { revalidateHooks } from '@/hooks/revalidateSite'

/**
 * Dated progress entries of a development project (text, progress %, photos). Public entries of a
 * published project are shown on its page; internal ones are for staff only. Written by staff with
 * Development projects → Edit, on projects within their scope.
 */
const MODULE = 'development-projects' as const
const viaProject = (where: Where | boolean): Where | boolean =>
  typeof where === 'boolean' ? where : (Object.fromEntries(Object.entries(where).map(([k, v]) => [`project.${k}`, v])) as Where)
const PUBLIC_UPDATES: Where = { and: [{ visibility: { equals: 'public' } }, { 'project._status': { equals: 'published' } }] }

const read: Access = ({ req }) => {
  if (isSuperAdmin(req.user)) return true
  const staff = viaProject(staffAccess(req.user, MODULE, 'view'))
  if (staff === false) return PUBLIC_UPDATES
  return staff === true ? true : { or: [PUBLIC_UPDATES, staff] }
}
const audit = auditRecord(MODULE, 'project-updates', 'title')

export const ProjectUpdates: CollectionConfig = {
  slug: 'project-updates',
  labels: { singular: 'Project update', plural: 'Project updates' },
  admin: {
    group: 'Panchayat & Development',
    hidden: true, // added from each project's "Progress updates" list
    useAsTitle: 'title',
    defaultColumns: ['date', 'title', 'project', 'visibility'],
  },
  defaultSort: '-date',
  access: {
    read,
    create: (({ req }) => can(req.user, MODULE, 'edit')) as Access,
    update: (({ req }) => viaProject(staffAccess(req.user, MODULE, 'edit'))) as Access,
    delete: (({ req }) => viaProject(staffAccess(req.user, MODULE, 'delete'))) as Access,
  },
  hooks: {
    beforeChange: [
      async ({ data, operation, req }) => {
        // Recorded by the server, never typed.
        if (operation === 'create' && req.user) data.author = req.user.id
        // Only on projects within the author's scope.
        const projectId = typeof data.project === 'object' && data.project ? data.project.id : data.project
        if (projectId && req.user && !isSuperAdmin(req.user)) {
          const scope = staffAccess(req.user, MODULE, 'edit')
          const ok =
            scope !== false &&
            (await req.payload.count({
              collection: 'development-projects',
              where: scope === true ? { id: { equals: projectId } } : { and: [{ id: { equals: projectId } }, scope] },
              overrideAccess: true,
              req,
            })).totalDocs > 0
          if (!ok) throw new APIError('You can only add updates to projects you work on.', 403, undefined, true)
        }
        return data
      },
    ],
    afterChange: [...revalidateHooks.afterChange, audit.afterChange],
    afterDelete: [...revalidateHooks.afterDelete, audit.afterDelete],
  },
  fields: [
    { name: 'project', type: 'relationship', relationTo: 'development-projects', required: true, index: true },
    {
      type: 'row',
      fields: [
        { name: 'date', type: 'date', required: true, index: true, defaultValue: () => new Date().toISOString(), admin: { width: '33%', date: { pickerAppearance: 'dayOnly' } } },
        { name: 'progressPercent', label: 'Progress (%)', type: 'number', min: 0, max: 100, admin: { width: '33%' } },
        {
          name: 'visibility',
          type: 'select',
          required: true,
          defaultValue: 'public',
          options: [
            { label: 'Public (once the project is published)', value: 'public' },
            { label: 'Internal (staff only)', value: 'internal' },
          ],
          admin: { width: '34%' },
        },
      ],
    },
    { name: 'title', type: 'text', required: true, localized: true, maxLength: 160 },
    { name: 'text', type: 'textarea', localized: true, maxLength: 3000 },
    { name: 'photos', type: 'upload', relationTo: 'media', hasMany: true, admin: { description: 'Genuine photographs of the work.' } },
    {
      name: 'author',
      type: 'relationship',
      relationTo: 'users',
      access: { read: fieldNeeds(MODULE, 'view'), create: () => false, update: () => false },
      admin: { position: 'sidebar', readOnly: true },
    },
  ],
}
