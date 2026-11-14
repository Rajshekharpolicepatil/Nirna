import { APIError, type CollectionConfig, type PayloadRequest } from 'payload'

import { superAdminFieldOnly, superAdminOnly, superAdminOrSelf } from '@/access'
import {
  accountStatuses,
  coverageLocations,
  DEFAULT_ROLE,
  isReporter,
  isSuperAdmin,
  roles,
  hiddenUnlessSuperAdmin,
} from '@/access/roles'

/** Active Super Admins other than `exceptId` (never leave the site without one). */
const otherActiveSuperAdmins = async (req: PayloadRequest, exceptId: number | string) =>
  (
    await req.payload.count({
      collection: 'users',
      where: {
        and: [
          { role: { equals: 'super-admin' } },
          { accountStatus: { equals: 'active' } },
          { id: { not_equals: exceptId } },
        ],
      },
      req,
    })
  ).totalDocs

export const Users: CollectionConfig = {
  slug: 'users',
  admin: {
    group: 'Settings',
    hidden: hiddenUnlessSuperAdmin,
    useAsTitle: 'email',
    defaultColumns: ['name', 'email', 'role', 'accountStatus', 'coverageLocation'],
  },
  auth: {
    // Brute-force protection (requirements §18): lock the account after repeated failures.
    maxLoginAttempts: 5,
    lockTime: 15 * 60 * 1000,
  },
  access: {
    // Active Super Admins and active reporters. Reporters see only News, the Media Library and
    // their dashboard (everything else is hidden, and protected by access rules anyway).
    // Residents use the public site.
    admin: ({ req }) => isSuperAdmin(req.user) || isReporter(req.user),
    read: superAdminOrSelf,
    // Only Super Admin creates accounts (§8.1). The very first account is created through
    // Payload's first-user screen, which the hook below makes the Super Admin.
    create: superAdminOnly,
    update: superAdminOrSelf,
    delete: superAdminOnly,
  },
  hooks: {
    beforeLogin: [
      ({ user }) => {
        // Only active accounts may sign in (requirements: "only active accounts can act").
        if (user?.accountStatus !== 'active') {
          throw new APIError('This account is inactive.', 403, undefined, true)
        }
        return user
      },
    ],
    beforeChange: [
      async ({ data, operation, originalDoc, req }) => {
        if (operation === 'create') {
          const { totalDocs } = await req.payload.count({ collection: 'users', req })
          // The very first account (Payload's first-user screen) becomes an active Super Admin.
          if (totalDocs === 0) return { ...data, role: 'super-admin', accountStatus: 'active' }
          return data
        }
        // Never lock the site out of its own administration.
        const wasActiveAdmin =
          originalDoc?.role === 'super-admin' && originalDoc?.accountStatus === 'active'
        const stillActiveAdmin =
          (data.role ?? originalDoc?.role) === 'super-admin' &&
          (data.accountStatus ?? originalDoc?.accountStatus) === 'active'
        if (wasActiveAdmin && !stillActiveAdmin) {
          if (req.user && String(req.user.id) === String(originalDoc.id)) {
            throw new APIError(
              'You cannot remove your own Super Admin role or deactivate your own account. Ask another Super Admin.',
              400,
              undefined,
              true,
            )
          }
          if ((await otherActiveSuperAdmins(req, originalDoc.id)) === 0) {
            throw new APIError(
              'The last active Super Admin cannot be changed.',
              400,
              undefined,
              true,
            )
          }
        }
        return data
      },
    ],
    beforeDelete: [
      async ({ id, req }) => {
        if (req.user && String(req.user.id) === String(id)) {
          throw new APIError('You cannot delete your own account.', 400, undefined, true)
        }
        const target = await req.payload.findByID({ collection: 'users', id, depth: 0, req })
        if (
          target?.role === 'super-admin' &&
          target.accountStatus === 'active' &&
          (await otherActiveSuperAdmins(req, id)) === 0
        ) {
          throw new APIError('The last active Super Admin cannot be deleted.', 400, undefined, true)
        }
      },
    ],
  },
  fields: [
    { name: 'name', type: 'text', required: true, maxLength: 120 },
    {
      name: 'role',
      type: 'select',
      required: true,
      defaultValue: DEFAULT_ROLE,
      options: [...roles],
      saveToJWT: true,
      // Users can never set or change their own role (§9, §10).
      access: { create: superAdminFieldOnly, update: superAdminFieldOnly },
      admin: { position: 'sidebar' },
    },
    {
      name: 'accountStatus',
      type: 'select',
      required: true,
      defaultValue: 'active',
      options: [...accountStatuses],
      // Users can never change their own status (§9, §10).
      access: { create: superAdminFieldOnly, update: superAdminFieldOnly },
      admin: {
        position: 'sidebar',
        description: 'Inactive accounts cannot sign in or do anything, effective immediately.',
      },
    },
    {
      name: 'coverageLocation',
      type: 'select',
      options: [...coverageLocations],
      // Set by the Super Admin only; a reporter cannot widen their own coverage.
      access: { create: superAdminFieldOnly, update: superAdminFieldOnly },
      admin: {
        position: 'sidebar',
        description: 'Area this reporter covers.',
        condition: (data) => data?.role === 'reporter',
      },
      validate: (value: unknown, { siblingData }: { siblingData: Record<string, unknown> }) =>
        siblingData?.role === 'reporter' && !value ? 'Choose the area this reporter covers.' : true,
    },
    {
      name: 'department',
      type: 'relationship',
      relationTo: 'departments',
      admin: {
        position: 'sidebar',
        description: 'For future department administrators. Not used for residents.',
      },
      access: { create: superAdminFieldOnly, update: superAdminFieldOnly },
    },
    {
      name: 'facility',
      type: 'relationship',
      relationTo: 'facilities',
      admin: {
        position: 'sidebar',
        description: 'For future facility administrators (a specific school, hospital, temple).',
      },
      access: { create: superAdminFieldOnly, update: superAdminFieldOnly },
    },
  ],
}
