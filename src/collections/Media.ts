import type { Access, CollectionConfig } from 'payload'

import { anyone } from '@/access'
import { staffCanUpload } from '@/access/permissions'
import { isReporter, isStaff, isSuperAdmin } from '@/access/roles'
import { auditMediaChange, auditMediaDelete } from '@/hooks/auditTrail'
import { revalidateHooks } from '@/hooks/revalidateSite'

/** Reporters, and staff who may create or edit content in some module. */
export const mayUpload = (user: unknown) => isReporter(user as never) || staffCanUpload(user)

/** Super Admin: all files. Reporters and staff: only files they uploaded themselves. */
const superAdminOrOwnUpload: Access = ({ req }) => {
  if (isSuperAdmin(req.user)) return true
  if (mayUpload(req.user)) return { uploadedBy: { equals: req.user!.id } }
  return false
}

/**
 * PUBLIC media (photos and documents for public pages).
 * Private complaint evidence will live in a separate, access-restricted collection (Phase 4).
 */
export const Media: CollectionConfig = {
  slug: 'media',
  admin: {
    group: 'Content',
    hidden: ({ user }) => !(isSuperAdmin(user) || mayUpload(user)),
    defaultColumns: ['filename', 'alt', 'isGenuineNirnaPhoto', 'updatedAt'],
  },
  // Payload's built-in Folders: a "Folders" view in the Media library (folder access: payload.config.ts).
  folders: true,
  hooks: {
    afterChange: [...revalidateHooks.afterChange, auditMediaChange],
    afterDelete: [...revalidateHooks.afterDelete, auditMediaDelete],
    beforeChange: [
      ({ data, operation, req }) => {
        // Record the uploader (server-side; not editable), so reporters manage only their own.
        if (operation === 'create' && req.user) data.uploadedBy = req.user.id
        return data
      },
    ],
  },
  access: {
    read: anyone,
    // Reporters and content staff add photos for their articles and records.
    create: ({ req }) => isSuperAdmin(req.user) || mayUpload(req.user),
    update: superAdminOrOwnUpload,
    delete: superAdminOrOwnUpload,
  },
  upload: {
    mimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'application/pdf'],
    imageSizes: [
      { name: 'thumbnail', width: 400 },
      { name: 'card', width: 800 },
      { name: 'hero', width: 1920 },
    ],
    adminThumbnail: 'thumbnail',
    focalPoint: true,
  },
  fields: [
    {
      name: 'alt',
      type: 'text',
      required: true,
      localized: true,
      admin: { description: 'Describe the image for screen-reader users, in each language.' },
    },
    { name: 'caption', type: 'text', localized: true },
    {
      name: 'isGenuineNirnaPhoto',
      type: 'checkbox',
      defaultValue: false,
      label: 'This is a genuine photograph taken in Nirna',
      admin: {
        description:
          'Leave unticked for illustrations, stock or generated images. The website never presents those as Nirna landmarks.',
      },
    },
    {
      name: 'uploadedBy',
      type: 'relationship',
      relationTo: 'users',
      access: {
        // Media is public; who uploaded a file is not.
        read: ({ req }) => isSuperAdmin(req.user) || isReporter(req.user) || isStaff(req.user),
        create: ({ req }) => isSuperAdmin(req.user),
        update: ({ req }) => isSuperAdmin(req.user),
      },
      admin: { position: 'sidebar', readOnly: true },
    },
    {
      name: 'credit',
      type: 'text',
      admin: { description: 'Photographer or source, and permission to use it.' },
    },
  ],
}
