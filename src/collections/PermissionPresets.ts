import type { CollectionConfig } from 'payload'

import { superAdminOnly } from '@/access'
import { hiddenUnlessSuperAdmin, roles } from '@/access/roles'
import { permissionsField } from '@/fields/permissionFields'
import { noteAccountsOfSet, updateAccountsAfterSetDeleted, updateAccountsOfSet } from '@/lib/accounts/effectivePermissions'

/**
 * Permission sets (User Management spec §2B, December 2026 update): named bundles of module
 * permissions (Panchayat Staff, School Staff, Hospital Staff…). A staff account can have SEVERAL
 * sets plus extra rows of its own; sets are LINKED, so editing one here changes everyone who has
 * it at once (lib/accounts/effectivePermissions.ts). Super Admin only.
 */
export const PermissionPresets: CollectionConfig = {
  slug: 'permission-presets',
  labels: { singular: 'Permission preset', plural: 'Permission presets' },
  admin: {
    group: 'User Management',
    hidden: hiddenUnlessSuperAdmin,
    useAsTitle: 'name',
    defaultColumns: ['name', 'role', 'description'],
    description:
      'Ready-made permission sets for Panchayat Staff accounts. Give a person one or more sets on their account. Changing a set here changes everyone who has it, at once.',
  },
  access: {
    read: superAdminOnly,
    create: superAdminOnly,
    update: superAdminOnly,
    delete: superAdminOnly,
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
      admin: { description: 'The role the account gets. Module rows apply to Panchayat Staff accounts only.' },
    },
    permissionsField({ withSelected: false, condition: (data) => data?.role === 'staff' }),
  ],
}
