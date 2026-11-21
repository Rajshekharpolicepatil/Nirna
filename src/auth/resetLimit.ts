import { APIError, type CollectionBeforeOperationHook, type Payload, type PayloadRequest } from 'payload'

import { ipHashOf } from '@/hooks/auditTrail'

/**
 * Limits on password-reset emails, applied to EVERY way of asking for one: the website form, Payload's
 * REST endpoints (/api/residents/forgot-password, /api/users/forgot-password), GraphQL and the Local
 * API. They stop the reset feature being used to flood someone's inbox or to use up the mailbox's
 * daily sending limit. Counted from the Audit Log, like failed sign-ins (auth/loginLimit.ts).
 */

/** Password-reset emails sent because of requests from one network address per hour. */
export const RESET_REQUESTS_PER_NETWORK_PER_HOUR = 5
/** Reset links sent to one account per hour. */
export const RESET_LINKS_PER_ACCOUNT_PER_HOUR = 3
/**
 * Payload ignores a new reset request for an account that had one in the last 20 minutes: no email,
 * no new token (the link already sent keeps working), and the same answer as any other request. With
 * 20 minutes between links, no path can send more than 3 per account per hour.
 */
export const RESET_MIN_INTERVAL_MS = 20 * 60 * 1000

/** Set on requests whose limits were already checked (website form, our REST endpoints). */
export const RESET_LIMITS_CHECKED = 'resetLimitsChecked'

export const TOO_MANY_RESETS_MESSAGE =
  'Too many password-reset requests from this network. Please try again in an hour.'

const hourAgo = () => new Date(Date.now() - 60 * 60 * 1000).toISOString()

/** Audit Log entries matching `where` in the last hour. */
export const countRecentAudit = async (payload: Payload, where: Record<string, unknown>[]) =>
  (
    await payload.count({
      collection: 'audit-log',
      where: { and: [...where, { createdAt: { greater_than: hourAgo() } }] } as never,
      overrideAccess: true,
    })
  ).totalDocs

/** Has this network address caused too many password-reset emails in the last hour? */
export async function tooManyResetRequests(payload: Payload, ipHash: string | undefined): Promise<boolean> {
  if (!ipHash) return false
  const recent = await countRecentAudit(payload, [
    { action: { in: ['auth.password_reset_requested', 'auth.password_reset_unknown'] } },
    { ipHash: { equals: ipHash } },
  ])
  return recent >= RESET_REQUESTS_PER_NETWORK_PER_HOUR
}

/** The address as Payload looks it up, so `Ravi@X.com` and `ravi@x.com` count as one. */
export const normaliseResetEmail = (value: unknown) => (typeof value === 'string' ? value.trim().toLowerCase() : '')

/** Refuses (429) when the requester's network has used up its hourly allowance. */
export async function assertResetAllowed(req: PayloadRequest): Promise<void> {
  if (await tooManyResetRequests(req.payload, ipHashOf(req.headers))) {
    throw new APIError(TOO_MANY_RESETS_MESSAGE, 429, undefined, true)
  }
}

/**
 * Payload's forgot-password operation, whichever way it was reached (GraphQL included): the network
 * limit applies unless the caller already checked it. Calls that send no email (staff invitations
 * create their link this way) are not limited. The per-account limit is Payload's own
 * `minRequestInterval` (RESET_MIN_INTERVAL_MS), which applies on every path.
 */
export const limitPasswordResets: CollectionBeforeOperationHook = async ({ args, operation, req }) => {
  if (operation !== 'forgotPassword') return args
  if ((args as { disableEmail?: boolean }).disableEmail || req.context?.[RESET_LIMITS_CHECKED]) return args
  await assertResetAllowed(req)
  return args
}
