import type { Access, FieldAccess, Where } from 'payload'

import { isActive, isSuperAdmin } from './roles'

/**
 * Delegated password resets (User Management spec §2, §7). The Super Admin may give an admin
 * account "Reset assigned users' passwords" together with an explicit list of accounts. That person
 * can then set a new password for THOSE accounts only — never for a Super Admin, never for
 * themselves through this route (their own password has its own form), never for residents (a
 * different collection). Nothing else on those accounts can be changed or seen beyond the basics.
 */

type Ref = number | string | { id?: number | string } | null | undefined
type MaybeDelegate =
  | {
      id?: number | string
      collection?: string | null
      role?: string | null
      accountStatus?: string | null
      accessExpiresAt?: string | null
      canResetPasswords?: boolean | null
      passwordResetTargets?: Ref[] | null
    }
  | null
  | undefined

const refId = (ref: Ref) => (typeof ref === 'object' && ref ? ref.id : ref)

/** An active, non-Super-Admin account holding the delegated reset permission. */
export const isPasswordDelegate = (user: unknown): boolean => {
  const u = user as MaybeDelegate
  return isActive(u) && u!.role !== 'super-admin' && Boolean(u!.canResetPasswords)
}

/** The accounts this delegate may reset (never themself). */
export const delegateTargetIds = (user: unknown): (number | string)[] => {
  if (!isPasswordDelegate(user)) return []
  const u = user as MaybeDelegate
  return (u!.passwordResetTargets ?? [])
    .map(refId)
    .filter((id): id is number | string => id !== undefined && id !== null && String(id) !== String(u!.id))
}

/** Is `user` resetting someone else's password as a delegate (not as Super Admin, not their own)? */
export const actsAsDelegateOn = (user: unknown, targetId: number | string | undefined): boolean =>
  !isSuperAdmin(user as MaybeDelegate) &&
  targetId !== undefined &&
  delegateTargetIds(user).some((id) => String(id) === String(targetId))

/**
 * Users read/update: the Super Admin everyone; an active account itself, plus (as a password
 * delegate) the accounts assigned to it — and never a Super Admin account.
 */
export const usersSelfOrDelegate: Access = ({ req }) => {
  if (isSuperAdmin(req.user)) return true
  if (!isActive(req.user as MaybeDelegate)) return false
  const self: Where = { id: { equals: req.user!.id } }
  const targets = delegateTargetIds(req.user)
  if (!targets.length) return self
  return { or: [self, { and: [{ id: { in: targets } }, { role: { not_equals: 'super-admin' } }] }] }
}

/** Field access: the Super Admin, or the account itself (never a delegate). */
export const superAdminOrSelfField: FieldAccess = ({ req, id, doc }) => {
  if (isSuperAdmin(req.user)) return true
  const target = id ?? (doc as { id?: number | string } | undefined)?.id
  return Boolean(req.user) && target !== undefined && String(req.user!.id) === String(target)
}

/** Admin navigation: the Users list is shown to the Super Admin and to password delegates. */
export const hiddenUnlessSuperAdminOrDelegate = ({ user }: { user: unknown }): boolean =>
  !(isSuperAdmin(user as MaybeDelegate) || delegateTargetIds(user).length > 0)
