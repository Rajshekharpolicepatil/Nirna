import type { CollectionConfig } from 'payload'

import { superAdminOnly } from '@/access'
import { hiddenUnlessSuperAdmin, roles } from '@/access/roles'
import { permissionsField } from '@/fields/permissionFields'

/**
 * Permission presets (User Management spec §2B): ready-made starting points for new accounts
 * (Panchayat Staff, School Staff, Hospital Staff…). Applying one COPIES its rows onto the account,
 * where the Super Admin can still add or remove switches; editing a preset later never changes
 * accounts it was already applied to. Super Admin only.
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
      'Starting points for new accounts. Applying a preset copies its permissions onto that one account; changing a preset here does not change existing accounts.',
  },
  access: {
    read: superAdminOnly,
    create: superAdminOnly,
    update: superAdminOnly,
    delete: superAdminOnly,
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
