import type {
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  CollectionBeforeDeleteHook,
  FieldHook,
  Payload,
  PayloadRequest,
} from 'payload'

import { ACTIONS, type Grant, moduleCollection, MODULES, type RecordRef, SCOPES } from '@/access/permissions'

/**
 * A staff member's FINAL permissions: the rows of every permission set they have (linked: editing a
 * set changes everyone who has it) plus their own extra rows. Saved on the account as
 * `effectivePermissions`, so every permission check stays a quick look-up on the signed-in account
 * (admin, REST, GraphQL and Local API alike). Rebuilt whenever the account is saved and whenever
 * one of its sets is changed or deleted.
 */

type Ref = number | string | { id?: number | string } | null | undefined
type AccountShape = { role?: unknown; permissions?: unknown; permissionSets?: unknown; workRecords?: unknown }

const idOf = (ref: Ref) => (typeof ref === 'object' && ref ? ref.id : ref)

/** "Their records" on the account, as { relationTo, value: id }. */
function recordRefs(value: unknown): RecordRef[] {
  return (Array.isArray(value) ? value : [])
    .map((r) => r as { relationTo?: string; value?: Ref })
    .filter((r) => r && typeof r.relationTo === 'string')
    .map((r) => ({ relationTo: r.relationTo, value: idOf(r.value) ?? null }) as RecordRef)
}

/**
 * A row reduced to what the checks read, tagged with where it came from (for the summary). A row
 * set to "Selected records" works on the account's "Their records" of that module (plus any records
 * picked on the row itself, from before "Their records" existed).
 */
function cleanRow(row: Grant, from: string, theirRecords: RecordRef[] = []): Grant & { from: string } {
  const clean: Grant & { from: string } = {
    module: row.module,
    viewScope: row.viewScope ?? 'all',
    modifyScope: row.modifyScope ?? row.viewScope ?? 'all',
    from,
  }
  for (const action of ACTIONS) clean[action] = Boolean(row[action])
  const picked: RecordRef[] = (row.selectedRecords ?? []).map((r) => ({ relationTo: r.relationTo, value: idOf(r.value as Ref) ?? null }) as RecordRef)
  if (clean.viewScope === 'selected' || clean.modifyScope === 'selected') {
    const collection = moduleCollection(row.module)
    for (const r of theirRecords) {
      if (r.relationTo === collection && !picked.some((p) => p.relationTo === r.relationTo && String(p.value) === String(r.value))) picked.push(r)
    }
  }
  if (picked.length) clean.selectedRecords = picked
  return clean
}

export async function computeEffectivePermissions(
  payload: Payload,
  account: AccountShape,
  req?: PayloadRequest,
): Promise<Grant[]> {
  if (account.role !== 'staff') return []
  const theirRecords = recordRefs(account.workRecords)
  const setIds = (Array.isArray(account.permissionSets) ? account.permissionSets : [])
    .map((s) => idOf(s as Ref))
    .filter((id): id is number | string => id !== undefined && id !== null)
  const sets = setIds.length
    ? (
        await payload.find({
          collection: 'permission-presets',
          where: { id: { in: setIds } },
          depth: 0,
          limit: setIds.length,
          pagination: false,
          overrideAccess: true,
          req,
        })
      ).docs
    : []
  const rows: Grant[] = []
  // A set made for another role (e.g. News Reporter) gives a staff member nothing.
  for (const set of sets) {
    if (set.role !== 'staff') continue
    for (const row of (set.permissions ?? []) as Grant[]) rows.push(cleanRow(row, `Role: ${set.name}`, theirRecords))
  }
  for (const row of (Array.isArray(account.permissions) ? account.permissions : []) as Grant[]) {
    rows.push(cleanRow(row, 'This person', theirRecords))
  }
  return rows
}

/** Field hook on `effectivePermissions`: always rebuilt from the account itself, never taken from input. */
export const rebuildEffectivePermissions: FieldHook = async ({ siblingData, originalDoc, req }) => {
  const pick = (key: keyof AccountShape) =>
    siblingData && key in siblingData ? siblingData[key] : (originalDoc as AccountShape | undefined)?.[key]
  return computeEffectivePermissions(
    req.payload,
    { role: pick('role'), permissions: pick('permissions'), permissionSets: pick('permissionSets'), workRecords: pick('workRecords') },
    req,
  )
}

/** Rebuild the final permissions of the given accounts (after one of their sets changed). */
export async function rebuildAccounts(req: PayloadRequest, ids: (number | string)[]) {
  for (const id of ids) {
    const account = await req.payload.findByID({ collection: 'users', id, depth: 0, overrideAccess: true, req })
    const effectivePermissions = await computeEffectivePermissions(req.payload, account, req)
    // A direct write of this one field: the account's own hooks (audit, password rules…) do not apply.
    await req.payload.db.updateOne({ collection: 'users', id, data: { effectivePermissions }, req, returning: false })
  }
}

export const accountsWithSet = async (req: PayloadRequest, setId: number | string) =>
  (
    await req.payload.find({
      collection: 'users',
      where: { permissionSets: { in: [setId] } },
      depth: 0,
      limit: 0,
      pagination: false,
      select: { role: true },
      overrideAccess: true,
      req,
    })
  ).docs.map((d) => d.id)

/** Permission sets: a changed set applies to everyone who has it, at once. */
export const updateAccountsOfSet: CollectionAfterChangeHook = async ({ doc, operation, req }) => {
  if (operation === 'update') await rebuildAccounts(req, await accountsWithSet(req, doc.id))
  return doc
}

/** Accounts that had a set being deleted, per delete request (the request's context cannot carry it). */
const accountsOfDeletedSet = new WeakMap<PayloadRequest, Map<string, (number | string)[]>>()

/** Before a set is deleted: note who has it (the link disappears with the set). */
export const noteAccountsOfSet: CollectionBeforeDeleteHook = async ({ id, req }) => {
  const noted = accountsOfDeletedSet.get(req) ?? new Map<string, (number | string)[]>()
  noted.set(String(id), await accountsWithSet(req, id))
  accountsOfDeletedSet.set(req, noted)
}

export const updateAccountsAfterSetDeleted: CollectionAfterDeleteHook = async ({ id, doc, req }) => {
  const noted = accountsOfDeletedSet.get(req)
  const ids = noted?.get(String(id)) ?? []
  noted?.delete(String(id))
  await rebuildAccounts(req, ids)
  return doc
}

const scopeLabel = (value: unknown, rows: Grant[] = []) => {
  if (value === 'selected') {
    const count = new Set(rows.flatMap((r) => (r.selectedRecords ?? []).map((s) => `${s.relationTo}:${String(idOf(s.value as Ref))}`))).size
    return count ? `Their records (${count})` : 'Their records (none picked yet)'
  }
  return SCOPES.find((s) => s.value === value)?.label ?? 'All records'
}

/**
 * One readable line per module of the final permissions, e.g.
 * "News: View, Create, Edit — All records (from Role: School Staff, This person)".
 */
export function summarisePermissions(rows: unknown): string {
  const list = (Array.isArray(rows) ? rows : []) as (Grant & { from?: string })[]
  if (!list.length) return 'No module permissions.'
  const lines: string[] = []
  for (const area of MODULES) {
    const mine = list.filter((r) => r.module === area.value)
    if (!mine.length) continue
    const on = ACTIONS.filter((a) => mine.some((r) => r[a])).map((a) => a[0]!.toUpperCase() + a.slice(1))
    const sees = [...new Set(mine.filter((r) => r.view).map((r) => scopeLabel(r.viewScope, mine)))]
    const changes = [
      ...new Set(mine.filter((r) => r.create || r.edit || r.publish || r.delete).map((r) => scopeLabel(r.modifyScope, mine))),
    ]
    const scope =
      sees.join(' + ') === changes.join(' + ') || !changes.length
        ? sees.join(' + ') || changes.join(' + ')
        : `sees ${sees.join(' + ') || 'nothing'}, changes ${changes.join(' + ')}`
    const from = [...new Set(mine.map((r) => r.from).filter(Boolean))].join(', ')
    lines.push(`${area.label}: ${on.length ? on.join(', ') : 'no switches'}${scope ? ` — ${scope}` : ''}${from ? ` (from ${from})` : ''}`)
  }
  return lines.join('\n')
}
