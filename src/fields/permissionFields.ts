import type { ArrayField, Field } from 'payload'

import { superAdminFieldOnly } from '@/access'
import { superAdminOrSelfField } from '@/access/accounts'
import {
  ACTIONS,
  ALL_RECORDS_ONLY_MODULES,
  DEPARTMENT_SCOPE_MODULES,
  type Grant,
  moduleCollection,
  MODULES,
  SCOPES,
  SELECTABLE_COLLECTIONS,
} from '@/access/permissions'

/**
 * The "Module permissions" rows, shared by staff accounts and Permission presets: one row per
 * module with the five switches and record access (which records the person may SEE, and which
 * they may CHANGE). Accounts also pick "Selected records"; presets cannot know those.
 */

/** Server-side rules for the rows (the same for accounts and presets). */
export function validatePermissionRows(rows: unknown, { withSelected }: { withSelected: boolean }): true | string {
  const list = (Array.isArray(rows) ? rows : []) as Grant[]
  const modules = list.map((r) => r?.module)
  if (new Set(modules).size !== modules.length) return 'Each module can be listed only once.'
  for (const r of list) {
    const label = MODULES.find((m) => m.value === r?.module)?.label ?? 'this module'
    const view = r?.viewScope ?? 'all'
    const modify = r?.modifyScope ?? view
    if ((view === 'department' || modify === 'department') && !DEPARTMENT_SCOPE_MODULES.includes(r.module as never)) {
      return "\"My department's records\" is only for Panchayat feedback, Project suggestions, Complaints, Development projects and Meetings."
    }
    // Financial records, website pages and the Village profile have no assignee or department:
    // they work on all records or none.
    if (ALL_RECORDS_ONLY_MODULES.includes(r?.module as never) && (view !== 'all' || modify !== 'all')) {
      // Short name ("Finance", not "Finance (draft and submit only)").
      return `${label.replace(/ \(.*\)$/, '')} can only be given for "All records".`
    }
    // You can only change records you can see: when seeing is limited, changing uses the same limit.
    if (view !== 'all' && modify !== view) {
      return `${label}: when "Records they can see" is limited, "Records they can change" must be the same.`
    }
    if (withSelected) {
      const picked = r?.selectedRecords ?? []
      const collection = moduleCollection(r?.module)
      // An empty selection is allowed (e.g. right after applying a preset): until records are
      // picked, the person reaches only records assigned to them.
      if (picked.some((p) => p?.relationTo !== collection)) return `${label}: pick only records of ${label}.`
    }
  }
  return true
}

const scopeField = (name: 'viewScope' | 'modifyScope', label: string, description: string): Field => ({
  name,
  label,
  type: 'select',
  required: true,
  defaultValue: 'all',
  options: [...SCOPES],
  admin: { width: '50%', description },
})

export function permissionsField({
  withSelected,
  condition,
  label = 'Module permissions',
  description = 'One row per module. Each switch is independent (Create does not include Edit, Edit does not include Publish). Changes apply at once.',
}: {
  withSelected: boolean
  condition?: (data: Record<string, unknown>) => boolean
  label?: string
  description?: string
}): ArrayField {
  return {
    name: 'permissions',
    label,
    type: 'array',
    labels: { singular: 'Module', plural: 'Modules' },
    // Only the Super Admin sets permissions; the person can see their own (a password delegate
    // looking at an assigned account cannot).
    access: { read: superAdminOrSelfField, create: superAdminFieldOnly, update: superAdminFieldOnly },
    admin: {
      condition: condition ? (data) => condition(data) : undefined,
      components: { RowLabel: '/components/admin/users/PermissionRowLabel#PermissionRowLabel' },
      description,
    },
    validate: (rows: unknown) => validatePermissionRows(rows, { withSelected }),
    fields: [
      {
        name: 'module',
        type: 'select',
        required: true,
        options: MODULES.map(({ label, value }) => ({ label, value })),
      },
      {
        type: 'row',
        fields: ACTIONS.map((action) => ({
          name: action,
          type: 'checkbox' as const,
          defaultValue: false,
          admin: { width: '20%' },
        })),
      },
      {
        type: 'row',
        fields: [
          scopeField('viewScope', 'Records they can see', 'For View. "Their records" = the records picked under "Their records" on the account.'),
          scopeField('modifyScope', 'Records they can change', 'For Create, Edit, Publish and Delete. If seeing is limited, this must be the same.'),
        ],
      },
      ...(withSelected
        ? ([
            {
              // Compatibility only: the single record scope used before this milestone, kept in step
              // with the new settings so the previous version of the site can run on this database
              // (a code-only rollback stays safe). Never wider than the new settings: "Selected
              // records" becomes "Assigned records only" here. Not shown, not used by this code.
              name: 'scope',
              type: 'select',
              defaultValue: 'all',
              options: SCOPES.filter((s) => s.value !== 'selected').map(({ label, value }) => ({ label, value })),
              admin: { hidden: true },
              hooks: {
                beforeChange: [
                  ({ siblingData }) => {
                    const modify = (siblingData as Grant | undefined)?.modifyScope ?? (siblingData as Grant | undefined)?.viewScope ?? 'all'
                    return modify === 'selected' ? 'assigned' : modify
                  },
                ],
              },
            },
            {
              name: 'selectedRecords',
              label: 'Selected records',
              type: 'relationship',
              relationTo: SELECTABLE_COLLECTIONS,
              hasMany: true,
              // Ids only when the account is loaded (they are checked on every request).
              maxDepth: 0,
              // Offer only this row's module.
              filterOptions: ({ relationTo, siblingData }) =>
                relationTo === moduleCollection((siblingData as Grant | undefined)?.module),
              // Replaced by "Their records" on the account (one list for every Role and row). Records
              // picked here before still count; not shown any more.
              admin: { hidden: true },
            },
          ] satisfies Field[])
        : []),
    ],
  }
}
