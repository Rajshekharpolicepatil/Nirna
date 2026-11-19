import { createHmac } from 'node:crypto'

import type { Payload } from 'payload'

import { sendAlreadyRegisteredEmail, sendNoAccountEmail } from '@/email/accountNotices'
import { ipHashOf } from '@/hooks/auditTrail'
import { isLocale, type Locale } from '@/i18n/config'
import { writeAudit } from '@/lib/audit'

import { resendResidentVerification } from './accountAdmin'

/**
 * "Forgot password" and repeat registrations from the public website. The page always shows the
 * same message, whatever address was typed (otherwise anyone could find out who has an account);
 * the EMAIL tells the owner of the mailbox what applies. Limits stop the forms being used to flood
 * someone's inbox. Counted from the Audit Log, like failed sign-ins (auth/loginLimit.ts).
 */

/** Password-reset requests from one network address per hour (all email addresses together). */
export const RESET_REQUESTS_PER_NETWORK_PER_HOUR = 5
/** Reset links sent to one resident account per hour. */
export const RESET_LINKS_PER_ACCOUNT_PER_HOUR = 3
/** "No account uses this address" notes to one address per hour. */
export const NO_ACCOUNT_NOTES_PER_ADDRESS_PER_HOUR = 1
/** Emails after repeat registrations of one address per hour. */
export const DUPLICATE_NOTICES_PER_ADDRESS_PER_HOUR = 2

const hourAgo = () => new Date(Date.now() - 60 * 60 * 1000).toISOString()

const countRecent = async (payload: Payload, where: Record<string, unknown>[]) =>
  (
    await payload.count({
      collection: 'audit-log',
      where: { and: [...where, { createdAt: { greater_than: hourAgo() } }] } as never,
      overrideAccess: true,
    })
  ).totalDocs

/**
 * An address WITHOUT an account is not written to the Audit Log (it is not a resident's data):
 * only this one-way key, enough to recognise the same address again within the hour.
 */
export const unknownAddressKey = (email: string) =>
  `unknown address ${createHmac('sha256', process.env.PAYLOAD_SECRET ?? '').update(email).digest('hex').slice(0, 16)}`

/** Has this network address asked for too many password resets in the last hour? */
export async function tooManyResetRequests(payload: Payload, ipHash: string | undefined): Promise<boolean> {
  if (!ipHash) return false
  const recent = await countRecent(payload, [
    { action: { in: ['auth.password_reset_requested', 'auth.password_reset_unknown'] } },
    { ipHash: { equals: ipHash } },
  ])
  return recent >= RESET_REQUESTS_PER_NETWORK_PER_HOUR
}

type Outcome = 'link' | 'no-account' | 'limited'

/**
 * Sends what applies to `email`: a resident account → Payload's password-reset link; no account →
 * a short note saying so, with a link to register. `headers` carry the visitor's network address
 * into the Audit Log entry (as a one-way hash).
 */
export async function handlePasswordResetRequest(
  payload: Payload,
  { email, language, headers }: { email: string; language: Locale; headers: Headers },
): Promise<Outcome> {
  const account = await payload.db.findOne<{ id: number }>({ collection: 'residents', where: { email: { equals: email } } })
  if (account) {
    const recent = await countRecent(payload, [
      { action: { equals: 'auth.password_reset_requested' } },
      { recordTitle: { equals: email } },
    ])
    if (recent >= RESET_LINKS_PER_ACCOUNT_PER_HOUR) return 'limited'
    // Payload creates the single-use link, emails it and records the request (Residents hooks). It
    // also ignores a repeat within 15 seconds (no token then).
    const token = await payload.forgotPassword({ collection: 'residents', data: { email }, req: { headers } })
    return token ? 'link' : 'limited'
  }
  const key = unknownAddressKey(email)
  const recent = await countRecent(payload, [
    { action: { equals: 'auth.password_reset_unknown' } },
    { recordTitle: { equals: key } },
  ])
  if (recent >= NO_ACCOUNT_NOTES_PER_ADDRESS_PER_HOUR) return 'limited'
  await sendNoAccountEmail(payload, { email, language })
  await writeAudit(payload, undefined, {
    action: 'auth.password_reset_unknown',
    module: 'auth',
    targetCollection: 'residents',
    recordTitle: key,
    ipHash: ipHashOf(headers),
    actor: { type: 'system', label: 'Website' },
  })
  return 'no-account'
}

/**
 * Someone registered with an address that already has an account. Not confirmed yet → a fresh
 * confirmation link (the old one stops working); confirmed → an email saying they already have an
 * account, with a link to sign in.
 */
export async function handleDuplicateRegistration(
  payload: Payload,
  { email, language, ipHash }: { email: string; language: Locale; ipHash?: string },
): Promise<'verification' | 'notice' | 'limited' | 'none'> {
  const account = await payload.db.findOne<{
    id: number
    name?: string
    _verified?: boolean
    preferredLanguage?: string
    accountStatus?: string
  }>({ collection: 'residents', where: { email: { equals: email } } })
  if (!account || account.accountStatus === 'deleted') return 'none'
  const recent = await countRecent(payload, [
    { action: { equals: 'resident.registration_duplicate' } },
    { recordTitle: { equals: email } },
  ])
  if (recent >= DUPLICATE_NOTICES_PER_ADDRESS_PER_HOUR) return 'limited'
  const accountLanguage = isLocale(account.preferredLanguage) ? account.preferredLanguage : language
  const sent = account._verified
    ? (await sendAlreadyRegisteredEmail(payload, { email, name: account.name ?? '', language: accountLanguage }), 'notice' as const)
    : (await resendResidentVerification(payload, account.id), 'verification' as const)
  await writeAudit(payload, undefined, {
    action: 'resident.registration_duplicate',
    module: 'residents',
    targetCollection: 'residents',
    recordId: account.id,
    recordTitle: email,
    ipHash,
    actor: { type: 'system', label: 'Website' },
  })
  return sent
}
