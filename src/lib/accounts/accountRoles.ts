import { APIError, type CollectionBeforeChangeHook, type CollectionBeforeValidateHook, type PayloadRequest } from 'payload'

import { moduleCollection } from '@/access/permissions'
import { isSuperAdmin } from '@/access/roles'

/**
 * Accounts and Roles (December 2026): the Super Admin no longer picks a "role" from a list. The
 * account form has a "Super Admin (full access)" tick box and a list of Roles (made under
 * User Management → Roles). The stored `role` that every access rule reads is worked out here:
 *
 * - Super Admin ticked                → super-admin
 * - the built-in "News Reporter" Role → reporter (fixed reporter rules; used on its own)
 * - any other Roles, or none          → staff (permissions come from the Roles + extra rows)
 */

type Ref = number | string | { id?: number | string; value?: number | string } | null | undefined
const idOf = (ref: Ref) => (typeof ref === 'object' && ref ? (ref.id ?? ref.value) : ref)
const ids = (value: unknown) =>
  (Array.isArray(value) ? (value as Ref[]) : []).map(idOf).filter((id): id is number | string => id !== undefined && id !== null)

export const REPORTER_SUMMARY =
  'News Reporter (built in): writes News articles and edits, publishes or deletes only their own, within their coverage area. Can read every article.'

/** Ids of the built-in News Reporter Role(s). */
async function reporterRoleIds(req: PayloadRequest): Promise<(number | string)[]> {
  const { docs } = await req.payload.find({
    collection: 'permission-presets',
    where: { role: { equals: 'reporter' } },
    depth: 0,
    limit: 10,
    pagination: false,
    overrideAccess: true,
    req,
  })
  return docs.map((d) => d.id)
}

/**
 * Works out `role` from the Super Admin's form, before validation (so reporter-only checks see the
 * result). The server's own code (no signed-in user) sets `role` itself and is left alone.
 */
export const deriveAccountRole: CollectionBeforeValidateHook = async ({ data, originalDoc, operation, req }) => {
  if (!data || !req.user || !isSuperAdmin(req.user)) return data
  // A role changed directly (API, server tools) wins. The form never does this: it sends the
  // stored role back unchanged and decides through the tick box and the Roles.
  if (operation === 'update' && data.role && data.role !== originalDoc?.role) return data
  const current = (data.role ?? originalDoc?.role) as string | undefined
  // Ticked → Super Admin. A new account sent with role "super-admin" (no form) stays one; an existing
  // Super Admin stays one unless the box is sent unticked.
  const full =
    data.fullAccess === true ||
    (operation === 'create' ? data.role === 'super-admin' : data.fullAccess !== false && current === 'super-admin')
  if (full) {
    data.role = 'super-admin'
    return data
  }
  const hasRoles = Array.isArray(data.permissionSets)
  if (!hasRoles) {
    // No Roles sent: keep the role, except a Super Admin whose box was unticked.
    if (current === 'super-admin') data.role = 'staff'
    return data
  }
  const chosen = ids(data.permissionSets)
  const reporter = chosen.length ? await reporterRoleIds(req) : []
  const isReporter = chosen.some((id) => reporter.some((r) => String(r) === String(id)))
  if (isReporter) {
    const extraRows = ('permissions' in data ? data.permissions : originalDoc?.permissions) as unknown[] | undefined
    if (chosen.length > 1 || extraRows?.length) {
      throw new APIError(
        'News Reporter is a built-in Role with its own fixed rules: use it on its own, without other Roles or extra permissions. For someone who writes news and does other work, give them a Role with News permissions instead.',
        400,
        undefined,
        true,
      )
    }
  }
  data.role = isReporter ? 'reporter' : 'staff'
  return data
}

/** A reporter account always shows the News Reporter Role (also when made by the server's own code). */
export const keepReporterRole: CollectionBeforeChangeHook = async ({ data, originalDoc, req }) => {
  // Only where Roles are decided: the Super Admin or the server's own code.
  if (req.user && !isSuperAdmin(req.user)) return data
  const role = data.role ?? originalDoc?.role
  if (role !== 'reporter') return data
  const current = ids('permissionSets' in data ? data.permissionSets : originalDoc?.permissionSets)
  const reporter = await reporterRoleIds(req)
  if (!reporter.length || current.some((id) => reporter.some((r) => String(r) === String(id)))) return data
  data.permissionSets = [reporter[0]]
  return data
}

/**
 * "Their records" offers only the kinds of records the person's Roles and extra permissions use
 * with "Their records" (a School Staff Role → Facilities; nothing else). Read from the form as it
 * is being filled in, so choosing another Role changes the list at once.
 */
export async function theirRecordCollections(req: PayloadRequest, data: Record<string, unknown> | undefined): Promise<Set<string>> {
  const wanted = new Set<string>()
  const add = (rows: unknown) => {
    for (const row of (Array.isArray(rows) ? rows : []) as { module?: string; viewScope?: string; modifyScope?: string }[]) {
      if (row?.viewScope !== 'selected' && row?.modifyScope !== 'selected') continue
      const collection = moduleCollection(row.module)
      if (collection) wanted.add(collection)
    }
  }
  add(data?.permissions)
  const chosen = ids(data?.permissionSets)
  if (chosen.length) {
    const { docs } = await req.payload.find({
      collection: 'permission-presets',
      where: { and: [{ id: { in: chosen } }, { role: { equals: 'staff' } }] },
      depth: 0,
      limit: chosen.length,
      pagination: false,
      overrideAccess: true,
      req,
    })
    for (const role of docs) add(role.permissions)
  }
  return wanted
}
