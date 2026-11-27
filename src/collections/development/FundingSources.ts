import type { CollectionConfig } from 'payload'

import { anyone } from '@/access'
import { hiddenUnlessSuperAdmin, isSuperAdmin } from '@/access/roles'
import { auditRecord } from '@/hooks/auditTrail'

const superAdminOnly = ({ req }: { req: { user?: unknown } }) => isSuperAdmin(req.user as never)
const audit = auditRecord('development-projects', 'funding-sources', 'name')

/**
 * Where the Panchayat's money comes from (a scheme, a grant, own revenue…). Managed by the Super
 * Admin. "Verified" is shown publicly so nobody mistakes an unchecked source for an official one
 * (decision D16: nothing is assumed verified).
 */
export const FundingSources: CollectionConfig = {
  slug: 'funding-sources',
  labels: { singular: 'Funding source', plural: 'Funding sources' },
  admin: {
    group: 'Panchayat & Development',
    hidden: hiddenUnlessSuperAdmin,
    useAsTitle: 'name',
    defaultColumns: ['name', 'type', 'verified', 'active'],
    description: 'Schemes, grants and other sources of funds. Managed by the Super Admin.',
  },
  access: { read: anyone, create: superAdminOnly, update: superAdminOnly, delete: superAdminOnly },
  hooks: { afterChange: [audit.afterChange], afterDelete: [audit.afterDelete] },
  fields: [
    { name: 'name', type: 'text', required: true, localized: true },
    {
      type: 'row',
      fields: [
        {
          name: 'type',
          type: 'select',
          required: true,
          options: [
            { label: 'Central government', value: 'central' },
            { label: 'State government', value: 'state' },
            { label: 'Panchayat own revenue', value: 'own' },
            { label: 'Grant / donation', value: 'grant' },
            { label: 'Other', value: 'other' },
          ],
          admin: { width: '50%' },
        },
        { name: 'schemeCode', type: 'text', maxLength: 60, admin: { width: '50%', description: 'Official scheme code, if any.' } },
      ],
    },
    { name: 'description', type: 'textarea', localized: true, maxLength: 500 },
    {
      name: 'verified',
      type: 'checkbox',
      defaultValue: false,
      label: 'Verified from an official document',
      admin: { position: 'sidebar' },
    },
    { name: 'active', type: 'checkbox', defaultValue: true, admin: { position: 'sidebar' } },
  ],
}
