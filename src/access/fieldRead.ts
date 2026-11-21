import type { FieldAccess, FieldHook } from 'payload'

import { isActive } from './roles'

/**
 * Phase 1 (K12): field-level read rules for internal or not-yet-verified details. The website only
 * ever shows these once they are verified; now the public API (REST and GraphQL) holds them back too.
 * Admin accounts (Super Admin, Panchayat Staff, News Reporters) still see everything in the admin.
 */

/** Internal notes and keys: admin accounts only. */
export const adminAccountsOnly: FieldAccess = ({ req }) => isActive(req.user)

/** True in this language? (A per-language checkbox arrives as `{ kn: true, en: false }` until it is resolved.) */
const isTrueFor = (value: unknown, locale: string | undefined): boolean =>
  value === true ||
  (Boolean(locale) && typeof value === 'object' && value !== null && (value as Record<string, unknown>)[locale!] === true)

/** Shown to the public only when its "verified" checkbox (a sibling field) is ticked. */
export const shownWhenVerified =
  (flag: string): FieldAccess =>
  ({ req, siblingData }) =>
    isActive(req.user) || isTrueFor((siblingData as Record<string, unknown> | undefined)?.[flag], req.locale ?? undefined)

/**
 * The same rule for per-language rich text, as a read hook (a read rule on such a field makes
 * Payload fail on `?locale=all`). Unverified text comes back empty. With all languages at once,
 * each language's text is checked against that language's checkbox.
 */
export const blankUntilVerified =
  (flag: string): FieldHook =>
  ({ field, req, siblingData, value }) => {
    if (isActive(req.user)) return value
    const sibling = (siblingData ?? {}) as Record<string, unknown>
    const verified = sibling[flag]
    if (typeof verified !== 'object' || verified === null) return verified === true ? value : null
    // The checkbox may not be resolved to one language yet: use the language asked for.
    const locale = req.locale
    if (locale && locale !== 'all') return (verified as Record<string, unknown>)[locale] === true ? value : null
    // locale=all: find which language this value is, by identity in the all-languages map.
    const all = sibling[String((field as { name?: string }).name ?? '')] as Record<string, unknown> | undefined
    const language = Object.keys(all ?? {}).find((key) => all![key] === value)
    return language && (verified as Record<string, unknown>)[language] === true ? value : null
  }
