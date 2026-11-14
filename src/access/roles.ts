/**
 * Roles. `super-admin`, `reporter` and `resident` are active. The other roles from requirements
 * §8.2 can be added here later; the select field and access helpers read this list.
 */
export const roles = [
  { label: 'Super Admin', value: 'super-admin' },
  { label: 'Reporter', value: 'reporter' },
  { label: 'Registered Villager', value: 'resident' },
] as const

export type Role = (typeof roles)[number]['value']

export const DEFAULT_ROLE: Role = 'resident'

/** Only `active` accounts may sign in or do anything that needs an account. */
export const accountStatuses = [
  { label: 'Active', value: 'active' },
  { label: 'Inactive', value: 'inactive' },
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

type MaybeUser = { role?: string | null; accountStatus?: string | null } | null | undefined

/**
 * Checked on every request (Payload reloads the user from the database), so deactivating an
 * account takes effect immediately, even for someone who is already signed in.
 */
export const isActive = (user: MaybeUser): boolean => user?.accountStatus === 'active'

export const isSuperAdmin = (user: MaybeUser): boolean =>
  isActive(user) && user?.role === 'super-admin'

export const isReporter = (user: MaybeUser): boolean => isActive(user) && user?.role === 'reporter'

/**
 * Admin panel: hide a collection/global from everyone but the Super Admin (reporters see only
 * News and the Media Library). Hiding is convenience — access rules still protect the data.
 */
export const hiddenUnlessSuperAdmin = ({ user }: { user: unknown }): boolean =>
  !isSuperAdmin(user as MaybeUser)
