import { APIError, type CollectionBeforeOperationHook, type Payload } from 'payload'

import { ipHashOf } from '@/hooks/auditTrail'

/** Failed sign-ins allowed from one network address per window (any accounts). */
export const FAILED_LOGINS_PER_ADDRESS = 10
export const FAILED_LOGIN_WINDOW_MINUTES = 15

/** Has this (hashed) address failed too often recently? Counted from the Audit Log. */
export async function tooManyFailedLogins(payload: Payload, ipHash: string | undefined): Promise<boolean> {
  if (!ipHash) return false
  const recent = await payload.count({
    collection: 'audit-log',
    where: {
      and: [
        { action: { equals: 'auth.login_failed' } },
        { ipHash: { equals: ipHash } },
        { createdAt: { greater_than: new Date(Date.now() - FAILED_LOGIN_WINDOW_MINUTES * 60_000).toISOString() } },
      ],
    },
    overrideAccess: true,
  })
  return recent.totalDocs >= FAILED_LOGINS_PER_ADDRESS
}

/**
 * The same limit on Payload's own sign-in endpoints (/api/users/login, /api/residents/login), so
 * it cannot be avoided by skipping the website form. Applies to the admin sign-in too.
 */
export const limitFailedLogins: CollectionBeforeOperationHook = async ({ args, operation, req }) => {
  if (operation === 'login' && (await tooManyFailedLogins(req.payload, ipHashOf(req.headers)))) {
    throw new APIError('Too many failed sign-ins from this network. Please wait 15 minutes.', 429, undefined, true)
  }
  return args
}
