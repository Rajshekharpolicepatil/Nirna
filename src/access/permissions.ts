import type {
  Access,
  CollectionBeforeChangeHook,
  CollectionBeforeOperationHook,
  CollectionSlug,
  FieldAccess,
  Where,
} from 'payload'
import { APIError } from 'payload'

import { isStaff, isSuperAdmin } from './roles'

/**
 * ONE place for "who may do what" with village content (requirements §3).
 *
 * - Super Admin: everything.
 * - Panchayat Staff: per MODULE, five independent switches (View, Create, Edit, Publish, Delete)
 *   and a scope (All records / Assigned records only), all set by the Super Admin on the staff
 *   account. Nothing implies anything else.
 * - News Reporters: their fixed News rules (access/news.ts).
 * - Residents and the public: published content only.
 *
 * Every rule here runs on the server for the admin, REST, GraphQL and the Local API
 * (overrideAccess: false). The account is reloaded on every request, so a change by the Super
 * Admin applies to the very next request.
 */

export const MODULES = [
  { value: 'news', label: 'News', collection: 'news' },
  { value: 'events', label: 'Events', collection: 'events' },
  { value: 'places', label: 'Places (temples, landmarks)', collection: 'places' },
  { value: 'facilities', label: 'Facilities (schools, health, offices)', collection: 'facilities' },
  { value: 'map-locations', label: 'Village map locations', collection: 'map-locations' },
  // Resident Services (Phase 2): three modules sharing one collection, one per kind of submission.
  { value: 'feedback', label: 'Panchayat feedback', collection: 'resident-submissions' },
  { value: 'project-suggestions', label: 'Project suggestions', collection: 'resident-submissions' },
  { value: 'complaints', label: 'Complaints', collection: 'resident-submissions' },
  // Phase 3: Panchayat Management & Village Development.
  { value: 'development-projects', label: 'Development projects', collection: 'development-projects' },
  // Finance: staff draft and submit; ONLY the Super Admin approves (decision D4), whatever the
  // switches say. "All records" scope only (financial records have no assignee or department).
  { value: 'finance', label: 'Finance (draft and submit only)', collection: 'fund-transactions' },
  // Gram Sabha and Panchayat meetings, with their resolutions. Publish = publish the public notice
  // and approve the minutes (decision D9).
  { value: 'meetings', label: 'Gram Sabha and meetings', collection: 'meetings' },
  // Announcements and emergency alerts. Emergency alerts need Publish even to draft.
  { value: 'announcements', label: 'Announcements and emergency alerts', collection: 'announcements' },
] as const satisfies readonly { value: string; label: string; collection: CollectionSlug }[]

export type ModuleKey = (typeof MODULES)[number]['value']
export type Action = 'view' | 'create' | 'edit' | 'publish' | 'delete'
export const ACTIONS: readonly Action[] = ['view', 'create', 'edit', 'publish', 'delete']

export const SCOPES = [
  { label: 'All records', value: 'all' },
  { label: 'Assigned records only', value: 'assigned' },
  // Resident Services only (D5): records assigned to the staff member's own Department.
  { label: "My department's records", value: 'department' },
] as const

/** Modules whose records carry an assigned department (the only ones the department scope fits). */
export const DEPARTMENT_SCOPE_MODULES: readonly ModuleKey[] = ['feedback', 'project-suggestions', 'complaints', 'development-projects', 'meetings']

type Grant = { module?: string | null; scope?: string | null } & Partial<Record<Action, boolean | null>>
type MaybeAccount =
  | {
      id?: number | string
      collection?: string | null
      role?: string | null
      accountStatus?: string | null
      permissions?: Grant[] | null
      department?: number | { id?: number } | null
    }
  | null
  | undefined

/** The staff member's grant for a module (undefined = no access to that module). */
const grantFor = (user: MaybeAccount, module: ModuleKey): Grant | undefined =>
  isStaff(user) ? (user!.permissions ?? []).find((g) => g?.module === module) : undefined

/** May this account do `action` in `module` at all (before record scope)? */
export function can(user: unknown, module: ModuleKey, action: Action): boolean {
  if (isSuperAdmin(user as MaybeAccount)) return true
  return Boolean(grantFor(user as MaybeAccount, module)?.[action])
}

/**
 * The records a staff member may act on: all of them, only those assigned to them, or (Resident
 * Services only) those assigned to their department. `false` = none: a department scope without a
 * department on the account, or on a module that has no departments, gives nothing rather than all.
 */
export function scopeWhere(user: unknown, module: ModuleKey): Where | boolean {
  if (isSuperAdmin(user as MaybeAccount)) return true
  const grant = grantFor(user as MaybeAccount, module)
  if (grant?.scope === 'assigned') return { assignedTo: { equals: (user as { id: number }).id } }
  if (grant?.scope === 'department') {
    const dept = (user as MaybeAccount)?.department
    const deptId = typeof dept === 'object' && dept ? dept.id : dept
    if (!DEPARTMENT_SCOPE_MODULES.includes(module) || !deptId) return false
    return { assignedDepartment: { equals: deptId } }
  }
  return true
}

/**
 * The same record scope for a module's draft HISTORY (versions): there the fields live under
 * `version.` (e.g. `version.assignedTo`).
 */
export function versionScopeWhere(user: unknown, module: ModuleKey): Where | boolean {
  if (!can(user, module, 'view')) return false
  const scoped = scopeWhere(user, module)
  if (scoped === false) return false
  // Any scope filter (assigned person, department), with its fields under `version.`.
  return scoped === true ? true : (Object.fromEntries(Object.entries(scoped).map(([k, v]) => [`version.${k}`, v])) as Where)
}

/** `can` + record scope, as a Payload access result (false, true or a filter). */
export const staffAccess = (user: unknown, module: ModuleKey, ...actions: Action[]): boolean | Where =>
  actions.some((a) => can(user, module, a)) ? scopeWhere(user, module) : false

/** Field access: only accounts holding `action` in `module` (Super Admin always). */
export const fieldNeeds =
  (module: ModuleKey, action: Action): FieldAccess =>
  ({ req }) =>
    can(req.user, module, action)

/** Staff with Create or Edit in any module may add photos to the shared Media Library. */
export const staffCanUpload = (user: unknown): boolean =>
  isStaff(user as MaybeAccount) &&
  ((user as MaybeAccount)!.permissions ?? []).some((g) => g?.create || g?.edit)

// ---------------------------------------------------------------------------------------------
// Collections that use Payload drafts (`_status`): Events, Places, Facilities, Map Locations.
// ---------------------------------------------------------------------------------------------

const PUBLISHED: Where = { _status: { equals: 'published' } }

/**
 * Access for a drafts-based module. The public (and residents) see published records; staff see
 * what their View switch and scope allow. Draft history (versions) follows the same rule —
 * Payload's default would let ANY signed-in account read drafts.
 */
export function moduleAccess(module: ModuleKey) {
  const read: Access = ({ req }) => {
    if (isSuperAdmin(req.user)) return true
    const scoped = staffAccess(req.user, module, 'view')
    if (scoped === false) return PUBLISHED
    return scoped === true ? true : { or: [PUBLISHED, scoped] }
  }
  const readVersions: Access = ({ req }) => versionScopeWhere(req.user, module)
  return {
    read,
    readVersions,
    create: (({ req }) => can(req.user, module, 'create')) as Access,
    // Publishing is an update too; the publish rule itself is checked in `publishGuard`.
    update: (({ req }) => staffAccess(req.user, module, 'edit', 'publish')) as Access,
    delete: (({ req }) => staffAccess(req.user, module, 'delete')) as Access,
  }
}

/** Fields of a save that are not content (ignored when deciding whether content changed). */
// `minutesStatus`: approving minutes is a Publish step (Meetings, decision D9), not an edit.
const NON_CONTENT = new Set(['_status', 'status', 'updatedAt', 'createdAt', 'id', 'publishedAt', 'minutesStatus'])

/** True when the save changes anything besides the publication status. */
export function changesContent(data: Record<string, unknown>, original: Record<string, unknown> | undefined) {
  if (!original) return true
  return Object.keys(data).some(
    (key) => !NON_CONTENT.has(key) && JSON.stringify(data[key] ?? null) !== JSON.stringify(original[key] ?? null),
  )
}

/**
 * Hooks enforcing Edit vs Publish for a drafts-based module (Payload has no separate publish
 * permission). Publishing, "publish changes" and unpublishing need Publish; saving a draft needs
 * Edit (or Create for a new record); Publish without Edit may only publish what is there.
 * New records made by a staff member with "Assigned records only" are assigned to them.
 */
export function publishGuard(module: ModuleKey): {
  beforeOperation: CollectionBeforeOperationHook
  beforeChange: CollectionBeforeChangeHook
} {
  return {
    beforeOperation: ({ args, operation, req }) => {
      if (operation === 'create' || operation === 'update') {
        req.context.savingDraft = Boolean(args.draft) && (args.data as { _status?: string } | undefined)?._status !== 'published'
      }
      return args
    },
    beforeChange: ({ data, originalDoc, operation, req }) => {
      const user = req.user
      if (!user || isSuperAdmin(user)) return data
      if (!isStaff(user)) return data // other roles never get this far (access rules)
      const publishing = data._status === 'published'
      const unpublishing =
        !req.context.savingDraft && originalDoc?._status === 'published' && data._status === 'draft'
      if ((publishing || unpublishing) && !can(user, module, 'publish')) {
        throw new APIError('You can save this as a draft, but you do not have permission to publish.', 403, undefined, true)
      }
      if (operation === 'update' && !can(user, module, 'edit') && changesContent(data, originalDoc)) {
        throw new APIError('You can publish this record, but you do not have permission to edit it.', 403, undefined, true)
      }
      if (operation === 'create') {
        if (!can(user, module, 'create')) throw new APIError('You cannot create records here.', 403, undefined, true)
        if (scopeWhere(user, module) !== true) data.assignedTo = [user.id]
      }
      return data
    },
  }
}

/**
 * "Assigned to" field for module records (Assigned records only scope). Set by the Super Admin;
 * an assignment never grants permissions the person does not already have. Hidden from the
 * public API.
 */
export const assignedToField = {
  name: 'assignedTo',
  label: 'Assigned to',
  type: 'relationship' as const,
  relationTo: 'users' as const,
  hasMany: true,
  index: true,
  filterOptions: { role: { equals: 'staff' } },
  access: {
    read: (({ req }) => isSuperAdmin(req.user) || isStaff(req.user)) as FieldAccess,
    create: (({ req }) => isSuperAdmin(req.user)) as FieldAccess,
    update: (({ req }) => isSuperAdmin(req.user)) as FieldAccess,
  },
  admin: {
    position: 'sidebar' as const,
    description: 'Staff with “Assigned records only” can work on this record. Does not grant any permission by itself.',
  },
}

/** Admin navigation: show a module only to the Super Admin and staff with any switch in it. */
export const hiddenUnlessModule =
  (module: ModuleKey) =>
  ({ user }: { user: unknown }): boolean =>
    !ACTIONS.some((a) => can(user, module, a))

/** The same for a collection shared by several modules (Resident Submissions). */
export const hiddenUnlessAnyModule =
  (modules: readonly ModuleKey[]) =>
  ({ user }: { user: unknown }): boolean =>
    !modules.some((m) => ACTIONS.some((a) => can(user, m, a)))
