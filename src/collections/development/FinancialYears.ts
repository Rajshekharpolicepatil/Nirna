import { APIError, type CollectionConfig } from 'payload'

import { anyone } from '@/access'
import { hiddenUnlessSuperAdmin, isSuperAdmin } from '@/access/roles'
import { auditRecord } from '@/hooks/auditTrail'
import { FINANCIAL_YEAR, financialYearDates } from '@/lib/development/projects'

const superAdminOnly = ({ req }: { req: { user?: unknown } }) => isSuperAdmin(req.user as never)
const audit = auditRecord('development-projects', 'financial-years', 'label')

/**
 * Indian financial years, April–March (decision D2), managed by the Super Admin. Projects (and,
 * from Stage 3.3, financial records) choose from this list. A closed year accepts nothing new.
 */
export const FinancialYears: CollectionConfig = {
  slug: 'financial-years',
  labels: { singular: 'Financial year', plural: 'Financial years' },
  admin: {
    group: 'Panchayat & Development',
    hidden: hiddenUnlessSuperAdmin,
    useAsTitle: 'label',
    defaultColumns: ['label', 'status', 'startDate', 'endDate'],
    description: 'Financial years, April to March (e.g. 2026-27). Managed by the Super Admin.',
  },
  defaultSort: '-label',
  access: { read: anyone, create: superAdminOnly, update: superAdminOnly, delete: superAdminOnly },
  hooks: {
    beforeChange: [
      ({ data }) => {
        const dates = typeof data.label === 'string' ? financialYearDates(data.label) : null
        if (data.label !== undefined && !dates) throw new APIError('Use the form 2026-27 (April 2026 to March 2027).', 400, undefined, true)
        if (dates) Object.assign(data, { startDate: dates.start, endDate: dates.end })
        return data
      },
    ],
    afterChange: [audit.afterChange],
    afterDelete: [audit.afterDelete],
  },
  fields: [
    {
      name: 'label',
      label: 'Financial year',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      validate: (v: string | null | undefined) => (v && FINANCIAL_YEAR.test(v) && financialYearDates(v) ? true : 'Use the form 2026-27.'),
      admin: { description: 'e.g. 2026-27' },
    },
    {
      type: 'row',
      fields: [
        { name: 'startDate', type: 'date', admin: { readOnly: true, width: '50%', description: 'Set from the label (1 April).' } },
        { name: 'endDate', type: 'date', admin: { readOnly: true, width: '50%', description: 'Set from the label (31 March).' } },
      ],
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'open',
      options: [
        { label: 'Open', value: 'open' },
        { label: 'Closed (locked)', value: 'closed' },
      ],
      admin: { position: 'sidebar' },
    },
  ],
}
