/**
 * Accounts in the Users collection (the Payload admin): Super Admin, Panchayat Staff and News
 * Reporters. Residents are a SEPARATE collection (`residents`) and never pass any check here.
 */
export const roles = [
  { label: 'Super Admin', value: 'super-admin' },
  { label: 'Staff', value: 'staff' },
  { label: 'News Reporter', value: 'reporter' },
] as const

export type Role = (typeof roles)[number]['value']

/**
 * New accounts default to Staff: with no Roles a staff account can do nothing, and the account form
 * works the role out from the Roles chosen (lib/accounts/accountRoles.ts).
 */
export const DEFAULT_ROLE: Role = 'staff'

/**
 * Account statuses (requirements §10). Only `active` may do anything.
 * Staff: invited → active ⇄ suspended, expired. Reporters: invited → active ⇄ suspended,
 * deactivated. Super Admin: active.
 */
export const accountStatuses = [
  { label: 'Invited', value: 'invited' },
  { label: 'Active', value: 'active' },
  { label: 'Suspended', value: 'suspended' },
  { label: 'Expired', value: 'expired' },
  { label: 'Deactivated', value: 'deactivated' },
] as const

export type AccountStatus = (typeof accountStatuses)[number]['value']

/** Area a reporter covers (news coverage locations, plus "all"). */
export const coverageLocations = [
  { label: 'Nirna', value: 'nirna' },
  { label: 'Bidar', value: 'bidar' },
  { label: 'Karnataka', value: 'karnataka' },
  { label: 'India', value: 'india' },
  { label: 'All locations', value: 'all' },
] as const

type MaybeUser =
  | {
      collection?: string | null
      role?: string | null
      accountStatus?: string | null
      accessExpiresAt?: string | null
    }
  | null
  | undefined

/**
 * An account from the Users collection. A signed-in resident is also a `req.user`, but from
 * the `residents` collection and without a `role` — so a resident can never match a staff rule,
 * even if the two happen to share an ID number.
 */
export const isAdminAccount = (user: MaybeUser): boolean =>
  Boolean(user) && user!.collection !== 'residents' && typeof user!.role === 'string'

/** The access-expiry date has passed (temporary staff). */
export const isPastExpiry = (user: MaybeUser, now = Date.now()): boolean =>
  Boolean(user?.accessExpiresAt) && new Date(user!.accessExpiresAt!).getTime() <= now

/**
 * Checked on every request (Payload reloads the account from the database), so suspending,
 * deactivating or an expiry date passing takes effect immediately — even for someone already
 * signed in.
 */
export const isActive = (user: MaybeUser): boolean =>
  isAdminAccount(user) && user!.accountStatus === 'active' && !isPastExpiry(user)

export const isSuperAdmin = (user: MaybeUser): boolean =>
  isActive(user) && user?.role === 'super-admin'

export const isReporter = (user: MaybeUser): boolean => isActive(user) && user?.role === 'reporter'

export const isStaff = (user: MaybeUser): boolean => isActive(user) && user?.role === 'staff'

/**
 * Admin panel: hide a collection/global from everyone but the Super Admin. Hiding is
 * convenience — access rules still protect the data.
 */
export const hiddenUnlessSuperAdmin = ({ user }: { user: unknown }): boolean =>
  !isSuperAdmin(user as MaybeUser)
