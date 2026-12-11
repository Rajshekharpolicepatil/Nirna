import type { Access, CollectionConfig } from 'payload'

import { superAdminOnly } from '@/access'
import { hiddenUnlessSuperAdmin, isSuperAdmin, roles } from '@/access/roles'
import { permissionsField } from '@/fields/permissionFields'
import { noteAccountsOfSet, updateAccountsAfterSetDeleted, updateAccountsOfSet } from '@/lib/accounts/effectivePermissions'

/**
 * Roles (User Management spec §2B, December 2026 update; stored as "permission presets"): named
 * bundles of module permissions (Panchayat Staff, School Staff, Hospital Staff…) that the Super
 * Admin creates and edits. An account can have SEVERAL Roles plus extra rows of its own; Roles are
 * LINKED, so editing one here changes everyone who has it at once
 * (lib/accounts/effectivePermissions.ts). "News Reporter" is built in (fixed reporter rules, no
 * rows) and cannot be deleted. The old "Super Admin" preset is not listed: Super Admin is a tick box
 * on the account. Super Admin only.
 */
const listedRoles: Access = ({ req }) => isSuperAdmin(req.user) && { role: { not_equals: 'super-admin' } }
const ownRoles: Access = ({ req }) => isSuperAdmin(req.user) && { role: { equals: 'staff' } }

export const PermissionPresets: CollectionConfig = {
  slug: 'permission-presets',
  labels: { singular: 'Role', plural: 'Roles' },
  admin: {
    group: 'User Management',
    hidden: hiddenUnlessSuperAdmin,
    useAsTitle: 'name',
    defaultColumns: ['name', 'description', 'updatedAt'],
    description:
      'Create a Role for each kind of work (Panchayat office, School, Hospital…) and switch on what it may do. Give people one or more Roles on their account. Changing a Role here changes everyone who has it, at once. News Reporter is built in.',
  },
  access: {
    read: listedRoles,
    create: superAdminOnly,
    update: listedRoles,
    // The built-in News Reporter Role stays.
    delete: ownRoles,
  },
  hooks: {
    afterChange: [updateAccountsOfSet],
    beforeDelete: [noteAccountsOfSet],
    afterDelete: [updateAccountsAfterSetDeleted],
  },
  fields: [
    { name: 'name', type: 'text', required: true, unique: true, maxLength: 80 },
    { name: 'description', type: 'textarea', maxLength: 300 },
    {
      name: 'role',
      type: 'select',
      required: true,
      defaultValue: 'staff',
      options: [...roles],
      // "staff" for every Role made here; "reporter" only for the built-in News Reporter Role.
      admin: { hidden: true },
    },
    permissionsField({
      withSelected: false,
      condition: (data) => data?.role !== 'reporter' && data?.role !== 'super-admin',
      label: 'Permissions in this Role',
      description:
        'One row per module; each switch is independent (Create does not include Edit, Edit does not include Publish). "Their records" = the school, hospital… picked on each person\'s account.',
    }),
  ],
}
