import type { Access, Where } from 'payload'

import { isSignedInResident } from '@/collections/Residents'
import { SUBMISSION_KINDS } from '@/lib/residentServices/workflow'

import { type Action, can, scopeWhere } from './permissions'
import { isSuperAdmin } from './roles'

/**
 * Who may reach Resident Submissions and their history (Submission Updates). Payload applies these
 * to the admin, REST and the Local API alike, so a hidden button is never the protection.
 *
 * - Residents: their OWN records only, and only while their account is usable (Phase 1 K8). They
 *   create and change records only through the website's actions, which set the
 *   `RESIDENT_SERVICE_ACTION` context — something a REST or GraphQL caller cannot set.
 * - Staff: per kind, through the three Resident Services modules and their scope.
 * - Super Admin: everything.
 */

/** Set only by the website's server actions (never by an API caller). */
export const RESIDENT_SERVICE_ACTION = 'residentServiceAction'
export type ResidentServiceAction = 'create' | 'reply' | 'withdraw' | 'reopen' | 'rate'

/** Set only by the server's own hooks when they write history entries. */
export const SYSTEM_UPDATE = 'submissionSystemUpdate'

type Req = { user?: unknown; context?: Record<string, unknown> }

export const residentActionOf = (req: Req): ResidentServiceAction | undefined =>
  req.context?.[RESIDENT_SERVICE_ACTION] as ResidentServiceAction | undefined

const userId = (user: unknown) => (user as { id: number }).id

/**
 * Add a path in front of every field of a scope filter (`assignedTo` → `submission.assignedTo`;
 * `id` → `submission`).
 */
function prefixWhere(where: Where, prefix: string): Where {
  return Object.fromEntries(
    Object.entries(where).map(([key, value]) =>
      key === 'and' || key === 'or'
        ? [key, (value as Where[]).map((w) => prefixWhere(w, prefix))]
        : // The record itself ("Selected records") is the relationship field.
          [key === 'id' ? prefix : `${prefix}.${key}`, value],
    ),
  ) as Where
}

/**
 * The records a staff member may touch with any of `actions`: one clause per kind they hold a
 * matching switch for, limited by that module's scope. `false` = none.
 */
export function staffKindsWhere(user: unknown, actions: Action[], prefix?: string): Where | boolean {
  if (isSuperAdmin(user as never)) return true
  const clauses: Where[] = []
  for (const kind of SUBMISSION_KINDS) {
    if (!actions.some((a) => can(user, kind.module, a))) continue
    const scoped = scopeWhere(user, kind.module, actions.every((a) => a === 'view') ? 'view' : 'modify')
    if (scoped === false) continue
    const kindField = prefix ? `${prefix}.kind` : 'kind'
    const own: Where = { [kindField]: { equals: kind.value } }
    clauses.push(scoped === true ? own : { and: [own, prefix ? prefixWhere(scoped, prefix) : scoped] })
  }
  if (!clauses.length) return false
  return clauses.length === 1 ? clauses[0] : { or: clauses }
}

// --- Resident Submissions -------------------------------------------------------------------------

export const submissionAccess = {
  read: (({ req }) => {
    if (isSuperAdmin(req.user)) return true
    if (isSignedInResident(req.user)) return { resident: { equals: userId(req.user) } }
    return staffKindsWhere(req.user, ['view'])
  }) as Access,

  /** Only through the website's "send" action, by a signed-in active resident. */
  create: (({ req }) => isSignedInResident(req.user) && residentActionOf(req) === 'create') as Access,

  update: (({ req }) => {
    if (isSuperAdmin(req.user)) return true
    if (isSignedInResident(req.user)) {
      // A resident changes their submission only through a permitted action (withdraw, reopen,
      // rate); never with a direct API call. The hooks check the action against the status.
      const action = residentActionOf(req)
      return action && action !== 'create' ? { resident: { equals: userId(req.user) } } : false
    }
    return staffKindsWhere(req.user, ['edit', 'publish'])
  }) as Access,

  /** Staff close or reject instead (D4). */
  delete: (({ req }) => isSuperAdmin(req.user)) as Access,
}

// --- Submission Updates (the history) -------------------------------------------------------------

export const updateAccess = {
  read: (({ req }) => {
    if (isSuperAdmin(req.user)) return true
    if (isSignedInResident(req.user)) {
      return { and: [{ resident: { equals: userId(req.user) } }, { visibility: { equals: 'resident' } }] }
    }
    return staffKindsWhere(req.user, ['view'], 'submission')
  }) as Access,

  /**
   * Staff with Edit (internal notes) or Publish (replies) in any of the three modules, or a resident
   * replying through the website. The hook then checks the exact type, the record and its scope.
   */
  create: (({ req }) => {
    if (isSuperAdmin(req.user)) return true
    if (isSignedInResident(req.user)) return residentActionOf(req) === 'reply'
    return staffKindsWhere(req.user, ['edit', 'publish']) !== false
  }) as Access,

  /** History is never rewritten. */
  update: () => false,

  /** Only the Super Admin, and it is audited. */
  delete: (({ req }) => isSuperAdmin(req.user)) as Access,
}
