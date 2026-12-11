import type { CollectionBeforeOperationHook, CollectionConfig } from 'payload'

import { locales } from '@/i18n/config'

/**
 * Admin pickers (relationship drop-downs like "Their records") show a record's English name when it
 * has no Kannada one (and the other way round) instead of "Untitled".
 *
 * Only for the name look-ups those pickers make from an admin page: a REST read asking for nothing
 * but the title field. The public website, the admin's own lists and edit forms (server-side), and
 * every other API read keep `fallback: false`, so missing Kannada text still shows as missing
 * wherever content is read or edited (§7.4).
 */
const pickerNameLookup =
  (titleField: string): CollectionBeforeOperationHook =>
  ({ args, operation, req }) => {
    if (operation !== 'read' || req.payloadAPI !== 'REST' || !req.locale) return args
    const select = (args as { select?: Record<string, unknown> }).select
    const keys = select ? Object.keys(select) : []
    if (!keys.length || keys.some((k) => k !== titleField && k !== 'id')) return args
    const referer = req.headers?.get('referer') ?? ''
    let fromAdmin = false
    try {
      fromAdmin = new URL(referer).pathname.startsWith('/admin')
    } catch {
      fromAdmin = false
    }
    if (!fromAdmin) return args
    const other = locales.find((l) => l !== req.locale)
    if (other) req.fallbackLocale = other
    return args
  }

/** Adds the picker-name look-up to collections whose title field is translated. */
export function withAdminPickerNames(collection: CollectionConfig): CollectionConfig {
  const titleField = collection.admin?.useAsTitle
  const field = titleField && collection.fields.find((f) => 'name' in f && f.name === titleField)
  if (!field || !('localized' in field) || !field.localized) return collection
  return {
    ...collection,
    hooks: {
      ...collection.hooks,
      beforeOperation: [...(collection.hooks?.beforeOperation ?? []), pickerNameLookup(titleField)],
    },
  }
}
