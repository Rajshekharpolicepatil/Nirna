import type { CollectionConfig } from 'payload'
import { hiddenUnlessSuperAdmin } from '@/access/roles'

import { activeOrSuperAdmin, superAdminOnly } from '@/access'
import { revalidateHooks } from '@/hooks/revalidateSite'

/**
 * Complaint categories (requirements §11.11). Created now so they can be filled in;
 * the complaint workflow itself arrives in Phase 4.
 */
export const ComplaintCategories: CollectionConfig = {
  slug: 'complaint-categories',
  admin: {
    group: 'Complaints',
    hidden: hiddenUnlessSuperAdmin,
    useAsTitle: 'name',
    defaultColumns: ['name', 'department', 'status'],
  },
  hooks: revalidateHooks,
  access: {
    read: activeOrSuperAdmin,
    create: superAdminOnly,
    update: superAdminOnly,
    delete: superAdminOnly,
  },
  fields: [
    { name: 'name', type: 'text', required: true, localized: true },
    { name: 'description', type: 'textarea', localized: true },
    {
      // Phase 2 (D2): the same list serves complaint and feedback categories.
      name: 'usedFor',
      label: 'Used for',
      type: 'select',
      hasMany: true,
      required: true,
      defaultValue: ['complaint'],
      options: [
        { label: 'Complaints', value: 'complaint' },
        { label: 'Panchayat feedback', value: 'feedback' },
      ],
    },
    {
      // Phase 2 (D7): set by the Super Admin; empty = no deadline. No statutory period is assumed.
      type: 'row',
      fields: [
        {
          name: 'respondWithinDays',
          label: 'Respond within (days)',
          type: 'number',
          min: 1,
          max: 365,
          admin: { width: '50%', description: 'Complaints only. Empty = no response deadline.' },
        },
        {
          name: 'resolveWithinDays',
          label: 'Resolve within (days)',
          type: 'number',
          min: 1,
          max: 730,
          admin: { width: '50%', description: 'Complaints only. Empty = no resolution deadline.' },
        },
      ],
    },
    {
      name: 'department',
      type: 'relationship',
      relationTo: 'departments',
      admin: { description: 'Default department for complaints in this category.' },
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'active',
      options: [
        { label: 'Active', value: 'active' },
        { label: 'Inactive', value: 'inactive' },
      ],
      admin: { position: 'sidebar' },
    },
    { name: 'sortOrder', type: 'number', defaultValue: 100, admin: { position: 'sidebar' } },
  ],
}
