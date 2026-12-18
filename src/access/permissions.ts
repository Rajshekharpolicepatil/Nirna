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
 *   and two record scopes, all set by the Super Admin on the staff account: the records they may
 *   SEE and the records they may CHANGE (All / Assigned / Selected / My department). Nothing
 *   implies anything else.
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
  // The public list of important phone numbers (/contacts). "All records" only.
  { value: 'important-contacts', label: 'Important phone numbers', collection: 'important-contacts' },
  // Dates on the public Village Calendar (/calendar). "All records" only.
  { value: 'calendar-dates', label: 'Calendar dates', collection: 'calendar-dates' },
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
  // Website pages (Home, About, Contact…). "All records" only; staff may move nothing to the Trash
  // (pages have none) and only the Super Admin deletes a page.
  { value: 'pages', label: 'Website pages', collection: 'pages' },
  // The one Village Profile form (facts, population, contact). View and Edit only; saved live.
  { value: 'village-profile', label: 'Village profile', collection: undefined },
] as const satisfies readonly { value: string; label: string; collection: CollectionSlug | undefined }[]

export type ModuleKey = (typeof MODULES)[number]['value']
export type Action = 'view' | 'create' | 'edit' | 'publish' | 'delete'
export const ACTIONS: readonly Action[] = ['view', 'create', 'edit', 'publish', 'delete']

export const SCOPES = [
  { label: 'All records', value: 'all' },
  { label: 'Assigned records only', value: 'assigned' },
  // The records in "Their records" on the account (the school, hospital… the person looks after).
  // Records assigned to the person (e.g. ones they create) stay reachable too.
  { label: 'Their records (chosen on the account)', value: 'selected' },
  // Resident Services, Development projects and Meetings: records of the person's own Department.
  { label: "My department's records", value: 'department' },
] as const

export type Scope = (typeof SCOPES)[number]['value']

/** Modules that only work on "All records" (no assignee, department or record picking). */
export const ALL_RECORDS_ONLY_MODULES: readonly ModuleKey[] = ['finance', 'pages', 'village-profile', 'important-contacts', 'calendar-dates']

/** Modules whose records carry an assigned department (the only ones the department scope fits). */
export const DEPARTMENT_SCOPE_MODULES: readonly ModuleKey[] = ['feedback', 'project-suggestions', 'complaints', 'development-projects', 'meetings']

/** The collection behind a module (several Resident Services modules share one). */
export const moduleCollection = (module: string | null | undefined): CollectionSlug | undefined =>
  MODULES.find((m) => m.value === module)?.collection

/** Every collection whose records can be picked as "Selected records" (Finance has none). */
export const SELECTABLE_COLLECTIONS = [
  ...new Set(
    MODULES.filter((m) => !ALL_RECORDS_ONLY_MODULES.includes(m.value))
      .map((m) => m.collection)
      .filter((c): c is NonNullable<typeof c> => Boolean(c)),
  ),
] as CollectionSlug[]

export type RecordRef = { relationTo?: string | null; value?: number | string | { id?: number | string } | null }

export type Grant = {
  module?: string | null
  /** Records the person may SEE in this module. */
  viewScope?: string | null
  /** Records the person may CHANGE (Edit, Publish, Delete, new records): never wider than viewScope. */
  modifyScope?: string | null
  selectedRecords?: RecordRef[] | null
} & Partial<Record<Action, boolean | null>>
type MaybeAccount =
  | {
      id?: number | string
      collection?: string | null
      role?: string | null
      accountStatus?: string | null
      permissions?: Grant[] | null
      /** Rows of the person's permission sets plus their own rows (kept up to date by hooks). */
      effectivePermissions?: unknown
      department?: number | { id?: number } | null
    }
  | null
  | undefined

/**
 * Every permission row that applies to a staff member: the rows of all their permission sets
 * (linked, so a change to a set applies to everyone who has it) plus their own extra rows. Stored
 * on the account as `effectivePermissions`; accounts saved before permission sets existed have
 * only their own rows.
 */
export function grantRows(user: unknown): Grant[] {
  const account = user as MaybeAccount
  if (!isStaff(account)) return []
  const effective = account!.effectivePermissions
  return (Array.isArray(effective) ? (effective as Grant[]) : (account!.permissions ?? [])).filter(Boolean)
}

/** The staff member's rows for one module (empty = no access to that module). */
const grantsFor = (user: unknown, module: ModuleKey): Grant[] => grantRows(user).filter((g) => g?.module === module)

/** May this account do `action` in `module` at all (before record scope)? Any of their rows counts. */
export function can(user: unknown, module: ModuleKey, action: Action): boolean {
  if (isSuperAdmin(user as MaybeAccount)) return true
  return grantsFor(user, module).some((g) => Boolean(g?.[action]))
}

/** IDs of a grant's selected records that belong to the module's own collection. */
export function selectedIds(grant: Grant | undefined, module: string): (number | string)[] {
  const collection = moduleCollection(module)
  return (grant?.selectedRecords ?? [])
    .filter((r) => r?.relationTo === collection)
    .map((r) => (typeof r.value === 'object' && r.value ? r.value.id : r.value))
    .filter((id): id is number | string => id !== undefined && id !== null)
}

/** Seeing (`view`) or changing (`modify`: Edit, Publish, Delete and new records). */
export type ScopeKind = 'view' | 'modify'

/**
 * The records a staff member may see or change: all of them, only those assigned to them, those
 * selected on their account (plus any assigned to them, e.g. ones they created), or those of their
 * department. `false` = none: a department scope without a department on the account, or on a
 * module that has no departments, gives nothing rather than all.
 */
export function scopeWhere(user: unknown, module: ModuleKey, kind: ScopeKind = 'modify'): Where | boolean {
  if (isSuperAdmin(user as MaybeAccount)) return true
  if (ALL_RECORDS_ONLY_MODULES.includes(module)) return true
  const rows = grantsFor(user, module)
  // With several rows (several permission sets, or a set plus own rows), the person gets the
  // records of EVERY row that gives the switch in question: seeing comes from rows with View,
  // changing from rows with Create, Edit, Publish or Delete.
  const relevant = rows.filter((g) => (kind === 'view' ? g.view : g.create || g.edit || g.publish || g.delete))
  const wheres: Where[] = []
  for (const grant of relevant.length ? relevant : rows) {
    const one = rowScopeWhere(user, module, grant, kind)
    if (one === true) return true
    if (one !== false) wheres.push(one)
  }
  if (!wheres.length) return rows.length ? false : true
  return wheres.length === 1 ? wheres[0]! : { or: wheres }
}

/** One row's records (see `scopeWhere`). */
function rowScopeWhere(user: unknown, module: ModuleKey, grant: Grant, kind: ScopeKind): Where | boolean {
  const scope = (kind === 'view' ? grant?.viewScope : grant?.modifyScope) ?? 'all'
  const assigned: Where = { assignedTo: { equals: (user as { id: number }).id } }
  if (scope === 'assigned') return assigned
  if (scope === 'selected') {
    const ids = selectedIds(grant, module)
    return ids.length ? { or: [{ id: { in: ids } }, assigned] } : assigned
  }
  if (scope === 'department') {
    const dept = (user as MaybeAccount)?.department
    const deptId = typeof dept === 'object' && dept ? dept.id : dept
    if (!DEPARTMENT_SCOPE_MODULES.includes(module) || !deptId) return false
    return { assignedDepartment: { equals: deptId } }
  }
  return true
}

/** A record filter rewritten for the versions table: fields under `version.`, the record is `parent`. */
function forVersions(where: Where): Where {
  return Object.fromEntries(
    Object.entries(where).map(([key, value]) =>
      key === 'and' || key === 'or'
        ? [key, (value as Where[]).map(forVersions)]
        : [key === 'id' ? 'parent' : `version.${key}`, value],
    ),
  ) as Where
}

/**
 * A record scope applied through a relationship (project updates → `project`, resolutions →
 * `meeting`): `assignedTo` → `project.assignedTo`, the record itself (`id`) → `project`.
 */
export function scopeThrough(where: Where | boolean, path: string): Where | boolean {
  if (typeof where === 'boolean') return where
  return Object.fromEntries(
    Object.entries(where).map(([key, value]) =>
      key === 'and' || key === 'or'
        ? [key, (value as Where[]).map((w) => scopeThrough(w, path))]
        : [key === 'id' ? path : `${path}.${key}`, value],
    ),
  ) as Where
}

/** The viewing scope for a module's draft HISTORY (versions). */
export function versionScopeWhere(user: unknown, module: ModuleKey): Where | boolean {
  if (!can(user, module, 'view')) return false
  const scoped = scopeWhere(user, module, 'view')
  if (scoped === false) return false
  return scoped === true ? true : forVersions(scoped)
}

/**
 * `can` + record scope, as a Payload access result (false, true or a filter). Asking only for View
 * uses the viewing scope; any other action the (equal or narrower) modifying scope.
 */
export const staffAccess = (user: unknown, module: ModuleKey, ...actions: Action[]): boolean | Where =>
  actions.some((a) => can(user, module, a))
    ? scopeWhere(user, module, actions.every((a) => a === 'view') ? 'view' : 'modify')
    : false

/** Field access: only accounts holding `action` in `module` (Super Admin always). */
export const fieldNeeds =
  (module: ModuleKey, action: Action): FieldAccess =>
  ({ req }) =>
    can(req.user, module, action)

/** Staff with Create or Edit in any module may add photos to the shared Media Library. */
export const staffCanUpload = (user: unknown): boolean => grantRows(user).some((g) => g?.create || g?.edit)

// ---------------------------------------------------------------------------------------------
// Collections that use Payload drafts (`_status`): Events, Places, Facilities, Map Locations.
// ---------------------------------------------------------------------------------------------

const PUBLISHED: Where = { _status: { equals: 'published' } }

/**
 * Access for a drafts-based module. The public (and residents) see published records; staff see
 * what their View switch and scope allow. Draft history (versions) follows the same rule —
 * Payload's default would let ANY signed-in account read drafts.
 */
export function moduleAccess(module: ModuleKey, { publicAlso }: { publicAlso?: () => Where } = {}) {
  const read: Access = ({ req }) => {
    if (isSuperAdmin(req.user)) return true
    const scoped = staffAccess(req.user, module, 'view')
    // `publicAlso`: an extra condition for what the public sees (Events: not yet expired).
    const visible: Where = publicAlso ? { and: [PUBLISHED, publicAlso()] } : PUBLISHED
    if (scoped === false) return visible
    return scoped === true ? true : { or: [visible, scoped] }
  }
  const readVersions: Access = ({ req }) => versionScopeWhere(req.user, module)
  return {
    read,
    readVersions,
    create: (({ req }) => can(req.user, module, 'create')) as Access,
    // Publishing is an update too; the publish rule itself is checked in `publishGuard`. Moving a
    // record to the Trash is also an update in Payload: it needs Delete, not Edit.
    update: (({ req, data }) =>
      isTrashing(data) ? staffAccess(req.user, module, 'delete') : staffAccess(req.user, module, 'edit', 'publish')) as Access,
    delete: trashOnlyDelete(module),
  }
}

/** Payload sets `deletedAt` on the data when a record is being moved to the Trash. */
export const isTrashing = (data: unknown): boolean => Boolean((data as { deletedAt?: unknown } | undefined)?.deletedAt)

/**
 * Content Trash (spec §5). Payload runs both "move to Trash" and "delete permanently" through
 * `delete` access, with `data.deletedAt` set only for the first. Staff with Delete may move records
 * within their scope to the Trash; restoring and deleting permanently are for the Super Admin.
 */
export const trashOnlyDelete =
  (module: ModuleKey): Access =>
  ({ req, data }) => {
    if (isSuperAdmin(req.user)) return true
    return isTrashing(data) ? staffAccess(req.user, module, 'delete') : false
  }

/** Fields of a save that are not content (ignored when deciding whether content changed). */
// `minutesStatus`: approving minutes is a Publish step (Meetings, decision D9), not an edit.
// `review…`: submitting for review / requesting changes is not an edit (set by the server).
// `deletedAt`: moving to the Trash is checked on its own.
const NON_CONTENT = new Set(['_status', 'status', 'updatedAt', 'createdAt', 'id', 'publishedAt', 'minutesStatus', 'reviewStatus', 'reviewRequestNote', 'reviewSubmittedBy', 'reviewSubmittedAt', 'deletedAt'])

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
      // Publishing (by anyone allowed to) settles any open review: the live page is now this version.
      // (Moving to / restoring from the Trash and the review steps are checked before this hook, in
      // lib/content/workflow.ts, and skip it.)
      if (data._status === 'published' && !req.context.savingDraft) {
        Object.assign(data, { reviewStatus: 'none', reviewRequestNote: null, reviewSubmittedBy: null, reviewSubmittedAt: null })
      }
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
