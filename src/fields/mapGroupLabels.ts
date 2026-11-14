import type { Field } from 'payload'

import type { MapGroup } from '@/components/map/config'

/**
 * Category labels ("Temples", "Education"…) shown as badges / legend entries. Same field names
 * as the Village Map block so editors see one familiar set.
 */
export const mapGroupLabelFields: Field = {
  type: 'collapsible',
  label: 'Category labels',
  admin: { initCollapsed: true },
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'templesLabel', type: 'text', localized: true, admin: { width: '33%' } },
        { name: 'educationLabel', type: 'text', localized: true, admin: { width: '33%' } },
        { name: 'healthcareLabel', type: 'text', localized: true, admin: { width: '33%' } },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'publicLabel', type: 'text', localized: true, admin: { width: '50%' } },
        { name: 'otherLabel', type: 'text', localized: true, admin: { width: '50%' } },
      ],
    },
  ],
}

type GroupLabelValues = {
  templesLabel?: string | null
  educationLabel?: string | null
  healthcareLabel?: string | null
  publicLabel?: string | null
  otherLabel?: string | null
}

export const groupLabels = (b: GroupLabelValues): Record<MapGroup, string> => ({
  temples: b.templesLabel ?? '',
  education: b.educationLabel ?? '',
  healthcare: b.healthcareLabel ?? '',
  public: b.publicLabel ?? '',
  other: b.otherLabel ?? '',
})
