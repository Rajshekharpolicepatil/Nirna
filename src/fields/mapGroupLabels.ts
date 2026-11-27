import type { Field } from 'payload'

import type { MapGroup } from '@/components/map/config'
import type { Locale } from '@/i18n/config'

/**
 * Names of each kind of place of worship ("Temple", "Church", "Masjid"), shown with its own icon in
 * the legend, list badges and marker details — so places are told apart by icon AND name, never by
 * colour alone. Empty fields fall back to WORSHIP_DEFAULTS in the page's language.
 */
export function worshipLabelRow(): Field {
  return {
    type: 'row',
    fields: [
      { name: 'templeLabel', type: 'text', localized: true, admin: { width: '33%', description: 'One temple, e.g. "Temple".' } },
      { name: 'churchLabel', type: 'text', localized: true, admin: { width: '33%', description: 'e.g. "Church".' } },
      { name: 'masjidLabel', type: 'text', localized: true, admin: { width: '33%', description: 'e.g. "Masjid".' } },
    ],
  }
}

export const WORSHIP_DEFAULTS: Record<Locale, Record<'temple' | 'church' | 'masjid', string>> = {
  en: { temple: 'Temple', church: 'Church', masjid: 'Masjid' },
  kn: { temple: 'ದೇವಾಲಯ', church: 'ಚರ್ಚ್', masjid: 'ಮಸೀದಿ' },
}

type WorshipLabelValues = { templeLabel?: string | null; churchLabel?: string | null; masjidLabel?: string | null }

/** Category → name, for the categories that have their own name on the map. */
export const worshipLabels = (b: WorshipLabelValues, locale: Locale): Record<string, string> => ({
  temple: b.templeLabel || WORSHIP_DEFAULTS[locale].temple,
  church: b.churchLabel || WORSHIP_DEFAULTS[locale].church,
  masjid: b.masjidLabel || WORSHIP_DEFAULTS[locale].masjid,
})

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
    worshipLabelRow(),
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
  // Named in Development Texts (Phase 3); the map components fill it in.
  development: '',
})
