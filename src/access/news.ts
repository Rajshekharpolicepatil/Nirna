import type { Access, FieldAccess, Where } from 'payload'

import { notExpired } from '@/lib/content/notExpired'

import { can, staffAccess, versionScopeWhere } from './permissions'
import { isReporter, isSuperAdmin } from './roles'

/**
 * News permissions (requirements §5, §6). Enforced by Payload for the admin, REST, GraphQL and
 * any Local API call made with `overrideAccess: false` — never only by hiding buttons.
 *
 * - Super Admin: everything.
 * - Active reporter: reads ALL news in the admin (other reporters' articles and drafts, external
 *   items — read-only); creates articles; edits, publishes and soft-deletes only their OWN,
 *   reporter-written articles; never external ones; never restores or permanently deletes.
 * - Panchayat Staff: their News switches (View / Create / Edit / Publish / Delete) and scope.
 * - Everyone else (public, residents): published articles only.
 */

const PUBLISHED: Where = { status: { equals: 'published' } }

/** The reporter's own, reporter-written articles. */
export const ownReporterArticles = (userId: number | string): Where => ({
  and: [{ author: { equals: userId } }, { newsOrigin: { equals: 'reporter' } }],
})

export const newsRead: Access = ({ req }) => {
  if (isSuperAdmin(req.user) || isReporter(req.user)) return true
  const scoped = staffAccess(req.user, 'news', 'view')
  // The public sees published articles until their "Expires on" moment.
  const publicNews: Where = { and: [PUBLISHED, notExpired()] }
  if (scoped === false) return publicNews
  return scoped === true ? true : { or: [publicNews, scoped] }
}

/** Revision history: the same people who may see unpublished articles. */
export const newsReadVersions: Access = ({ req }) => {
  // Reporters may read every article (§5.1), so also its history; staff within their scope.
  if (isSuperAdmin(req.user) || isReporter(req.user)) return true
  return versionScopeWhere(req.user, 'news')
}

export const newsCreate: Access = ({ req }) =>
  isSuperAdmin(req.user) || isReporter(req.user) || can(req.user, 'news', 'create')

export const newsUpdate: Access = ({ req, data }) => {
  if (isSuperAdmin(req.user)) return true
  if (isReporter(req.user)) return ownReporterArticles(req.user!.id)
  // Moving to the Trash is an update in Payload; it needs Delete, not Edit.
  const trashing = Boolean((data as { deletedAt?: unknown } | undefined)?.deletedAt)
  return staffAccess(req.user, 'news', 'edit', 'publish', ...(trashing ? (['delete'] as const) : []))
}

/**
 * Payload's Trash runs through `delete` access: `data.deletedAt` is set when moving to the
 * Trash; `data` is undefined for a permanent delete. Reporters and staff (with Delete) may only
 * move articles to the Trash; restoring and permanent deletion are for the Super Admin.
 */
export const newsDelete: Access = ({ req, data }) => {
  if (isSuperAdmin(req.user)) return true
  const trashing = Boolean((data as { deletedAt?: unknown } | undefined)?.deletedAt)
  if (!trashing) return false
  if (isReporter(req.user)) return ownReporterArticles(req.user!.id)
  return staffAccess(req.user, 'news', 'delete')
}

/** Fields only the Super Admin (or the server's own code) may set: ownership, origin, import data. */
export const superAdminNewsField: FieldAccess = ({ req }) => isSuperAdmin(req.user)

/** Homepage "Featured" and "Announcement": Super Admin, or staff with News → Publish. */
export const newsPlacementField: FieldAccess = ({ req }) => can(req.user, 'news', 'publish')

/** Who works with News in the admin: reporters, the Super Admin and staff with any News switch. */
export const usesNewsAdmin = (user: unknown): boolean =>
  isReporter(user as never) || (['view', 'create', 'edit', 'publish', 'delete'] as const).some((a) => can(user, 'news', a))

/** Admin navigation: hidden from everyone else. */
export const hiddenUnlessNews = ({ user }: { user: unknown }): boolean => !usesNewsAdmin(user)

