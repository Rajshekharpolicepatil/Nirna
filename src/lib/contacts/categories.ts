/**
 * Groups on the Important phone numbers page, in the order they are shown. "Emergency" numbers
 * appear as red cards at the top. The public words for each group are on the page's block
 * (Pages › Contacts › Important phone numbers › Group names), so staff can change them.
 */
export const CONTACT_CATEGORIES = [
  { value: 'emergency', label: 'Emergency' },
  { value: 'health', label: 'Health' },
  { value: 'panchayat', label: 'Panchayat and offices' },
  { value: 'power-water', label: 'Electricity and water' },
  { value: 'education', label: 'Schools and education' },
  { value: 'farming', label: 'Farming and animals' },
  { value: 'transport', label: 'Transport' },
  { value: 'other', label: 'Other' },
] as const

export type ContactCategory = (typeof CONTACT_CATEGORIES)[number]['value']

/** The field name in the block's "Group names" for a category (power-water → powerWater). */
export const categoryKey = (value: string) =>
  value.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase())
