import { ACTIONS, type Grant, MODULES, type ModuleKey, SCOPES } from '@/access/permissions'

/**
 * Permission presets (User Management spec §2B). A preset is a starting point: applying it COPIES
 * its rows onto one account. Changing that account afterwards never changes the preset, and
 * changing a preset never changes accounts it was applied to before.
 */

export type PresetRow = Pick<Grant, 'module' | 'viewScope' | 'modifyScope' | 'view' | 'create' | 'edit' | 'publish' | 'delete'>
export type PresetRole = 'staff' | 'reporter' | 'super-admin'

export type PresetDefinition = { name: string; description: string; role: PresetRole; permissions: PresetRow[] }

const row = (module: ModuleKey, switches: Partial<Record<(typeof ACTIONS)[number], boolean>>, scope: string): PresetRow => ({
  module,
  viewScope: scope,
  modifyScope: scope,
  view: false,
  create: false,
  edit: false,
  publish: false,
  delete: false,
  ...switches,
})

/**
 * The presets the owner approved on 2026-12-05 (design proposal §2.2, Q7). Created once by the
 * milestone migration; the Super Admin can change them afterwards in Permission presets.
 */
export const DEFAULT_PRESETS: PresetDefinition[] = [
  {
    name: 'Super Admin',
    description: 'Full access to everything, including accounts. No module rows are needed.',
    role: 'super-admin',
    permissions: [],
  },
  {
    name: 'News Reporter',
    description: 'Writes their own News articles within their coverage area (fixed News Reporter rules).',
    role: 'reporter',
    permissions: [],
  },
  {
    name: 'Panchayat Staff',
    description:
      "Sees their department's resident requests, development projects and meetings, and prepares announcements.",
    role: 'staff',
    permissions: [
      row('feedback', { view: true }, 'department'),
      row('project-suggestions', { view: true }, 'department'),
      row('complaints', { view: true }, 'department'),
      row('development-projects', { view: true }, 'department'),
      row('meetings', { view: true }, 'department'),
      row('announcements', { view: true, create: true, edit: true }, 'all'),
    ],
  },
  {
    name: 'School Staff',
    description: 'Looks after their own school page. Pick the school under “Their records” on the account.',
    role: 'staff',
    // Schools are Places on this site (December 2026).
    permissions: [row('places', { view: true, create: true, edit: true }, 'selected')],
  },
  {
    name: 'Hospital Staff',
    description: 'Looks after their own hospital or clinic page. Pick it under “Their records” on the account.',
    role: 'staff',
    permissions: [row('places', { view: true, create: true, edit: true }, 'selected')],
  },
]

/**
 * The account's permissions after applying a preset: the preset's rows, keeping the records already
 * selected for a module when the preset also uses "Selected records" there (so a school keeps its
 * school when the preset is re-applied).
 */
export function applyPresetRows(previous: Grant[] | null | undefined, preset: PresetRow[] | null | undefined): Grant[] {
  const before = new Map((previous ?? []).map((g) => [g.module, g]))
  return (preset ?? []).map((p) => {
    const next: Grant = {
      module: p.module,
      viewScope: p.viewScope ?? 'all',
      modifyScope: p.modifyScope ?? p.viewScope ?? 'all',
      view: Boolean(p.view),
      create: Boolean(p.create),
      edit: Boolean(p.edit),
      publish: Boolean(p.publish),
      delete: Boolean(p.delete),
    }
    const kept = before.get(p.module)?.selectedRecords
    if ((next.viewScope === 'selected' || next.modifyScope === 'selected') && kept?.length) {
      next.selectedRecords = kept.map((r) => ({
        relationTo: r.relationTo,
        value: typeof r.value === 'object' && r.value ? r.value.id : r.value,
      }))
    }
    return next
  })
}

const scopeLabel = (value: string | null | undefined) => SCOPES.find((s) => s.value === value)?.label ?? 'All records'

/** One readable line per module, for the review shown before a preset is applied. */
export function describeRows(rows: Grant[] | null | undefined): string[] {
  return (rows ?? []).map((g) => {
    const moduleLabel = MODULES.find((m) => m.value === g.module)?.label ?? g.module ?? '?'
    const on = ACTIONS.filter((a) => g[a]).map((a) => a[0]!.toUpperCase() + a.slice(1))
    const view = scopeLabel(g.viewScope)
    const modify = scopeLabel(g.modifyScope)
    const picked = g.selectedRecords?.length ? ` (${g.selectedRecords.length} selected)` : ''
    const scopes = view === modify ? view : `sees ${view}, changes ${modify}`
    return `${moduleLabel}: ${on.length ? on.join(', ') : 'no switches'} · ${scopes}${picked}`
  })
}
