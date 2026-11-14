import type { Access, FieldAccess, Where } from 'payload'

import { isReporter, isSuperAdmin } from './roles'

/**
 * News permissions (requirements: Reporter Permissions). Enforced by Payload for the admin,
 * REST, GraphQL and any Local API call made with `overrideAccess: false` — never only by
 * hiding buttons.
 *
 * - Super Admin: everything.
 * - Active reporter: sees published news plus their OWN articles in any state; creates
 *   articles; edits and soft-deletes only their own, reporter-written articles (never external
 *   ones); can never restore or permanently delete.
 * - Everyone else: published articles only.
 */

const PUBLISHED: Where = { status: { equals: 'published' } }

/** The reporter's own, reporter-written articles. */
export const ownReporterArticles = (userId: number | string): Where => ({
  and: [{ author: { equals: userId } }, { newsOrigin: { equals: 'reporter' } }],
})

export const newsRead: Access = ({ req }) => {
  if (isSuperAdmin(req.user)) return true
  if (isReporter(req.user)) return { or: [PUBLISHED, { author: { equals: req.user!.id } }] }
  return PUBLISHED
}

export const newsCreate: Access = ({ req }) => isSuperAdmin(req.user) || isReporter(req.user)

export const newsUpdate: Access = ({ req }) => {
  if (isSuperAdmin(req.user)) return true
  if (isReporter(req.user)) return ownReporterArticles(req.user!.id)
  return false
}

/**
 * Payload's Trash runs through `delete` access: `data.deletedAt` is set when moving to the
 * Trash; `data` is undefined for a permanent delete. Reporters may only move their own articles
 * to the Trash. (Restoring is blocked for reporters in the collection hook.)
 */
export const newsDelete: Access = ({ req, data }) => {
  if (isSuperAdmin(req.user)) return true
  const trashing = Boolean((data as { deletedAt?: unknown } | undefined)?.deletedAt)
  if (isReporter(req.user) && trashing) return ownReporterArticles(req.user!.id)
  return false
}

/** Fields only the Super Admin (or the server's own code) may set: ownership, origin, import data. */
export const superAdminNewsField: FieldAccess = ({ req }) => isSuperAdmin(req.user)
