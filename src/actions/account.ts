'use server'

import { createHash } from 'node:crypto'

import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { after } from 'next/server'

import { handleDuplicateRegistration, handlePasswordResetRequest, tooManyResetRequests } from '@/auth/accountRequests'
import { accountHref } from '@/auth/paths'
import {
  getPayloadClient,
  renewResidentSessionIfDue,
  setSessionCookie,
  signOutResident,
} from '@/auth/residentSession'
import { isLocale, type Locale } from '@/i18n/config'
import { tooManyFailedLogins } from '@/auth/loginLimit'
import { ipHashOf } from '@/hooks/auditTrail'
import { writeAudit } from '@/lib/audit'
import {
  type AccountFormState,
  type AccountMessage,
  checkEmail,
  type FieldErrors,
  hasErrors,
  newPasswordErrors,
  parseRegistration,
  tidyText,
} from '@/utilities/accountForms'

/**
 * Resident account actions for the public website. Each runs on the server, uses Payload's own
 * authentication (hashing, verification, lockout, sessions) and never trusts IDs or statuses
 * sent by the browser. Messages are codes; the wording comes from the CMS.
 */

const REGISTRATIONS_PER_SENDER_PER_HOUR = 3
const REGISTRATIONS_SITE_WIDE_PER_HOUR = 200

const fail = (message: AccountMessage, fields?: FieldErrors): AccountFormState => ({
  status: 'error',
  message,
  ...(fields && { fields }),
})
/** Field-by-field answer (shown under each field); the rules are in utilities/accountForms.ts. */
const invalid = (fields: FieldErrors) => fail('invalid', fields)
const localeOf = (form: FormData): Locale => {
  const l = form.get('language')
  return isLocale(l) ? l : 'kn'
}
const str = (form: FormData, name: string) => {
  const v = form.get(name)
  return typeof v === 'string' ? v : ''
}
/** Work that may take a moment (emails) runs after the answer is sent, so the answer is the same and immediate. */
const later = (work: () => Promise<unknown>, what: string) =>
  after(async () => {
    try {
      await work()
    } catch (err) {
      ;(await getPayloadClient()).logger.error({ err }, `${what} failed`)
    }
  })

/** One-way hash of the visitor's network address (rate limiting only; the address is not kept). */
async function senderKey() {
  const h = await headers()
  const ip = h.get('x-real-ip') || h.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
  return createHash('sha256').update(`${ip}|${process.env.PAYLOAD_SECRET ?? ''}`).digest('hex').slice(0, 32)
}

/** Map Payload's sign-in errors to message codes (no detail that helps guess accounts). */
function loginMessage(err: unknown): AccountMessage {
  const name = (err as { name?: string })?.name
  const status = (err as { status?: number })?.status
  if (name === 'UnverifiedEmail') return 'notVerified'
  if (name === 'LockedAuth' || status === 423) return 'locked'
  if (name === 'AuthenticationError' || status === 401) return 'loginFailed'
  if (status === 403) return 'blocked'
  return 'error'
}

export async function registerResident(
  _prev: AccountFormState,
  form: FormData,
): Promise<AccountFormState> {
  const parsed = parseRegistration(form, Date.now())
  if (!parsed.ok) {
    // Robots are told "check your email" and nothing is stored; a too-quick (autofilled) form is
    // asked to be sent again.
    if (parsed.reason === 'robot') return { status: 'ok' }
    if (parsed.reason === 'retry') return fail('retry')
    return invalid(parsed.fields)
  }
  const { data } = parsed
  try {
    const payload = await getPayloadClient()
    const key = await senderKey()
    const since = new Date(Date.now() - 60 * 60 * 1000).toISOString()
    const [mine, all, existing] = await Promise.all([
      payload.count({
        collection: 'residents',
        where: { and: [{ registrationKey: { equals: key } }, { createdAt: { greater_than: since } }] },
      }),
      payload.count({ collection: 'residents', where: { createdAt: { greater_than: since } } }),
      payload.count({ collection: 'residents', where: { email: { equals: data.email } } }),
    ])
    if (mine.totalDocs >= REGISTRATIONS_PER_SENDER_PER_HOUR || all.totalDocs >= REGISTRATIONS_SITE_WIDE_PER_HOUR) {
      return fail('rateLimited')
    }
    // Same answer on screen whether or not the address is already registered (no account guessing);
    // the email says which: a fresh confirmation link, or "you already have an account".
    if (existing.totalDocs > 0) {
      later(
        () => handleDuplicateRegistration(payload, { email: data.email, language: data.preferredLanguage, ipHash: key }),
        'Repeat registration email',
      )
      return { status: 'ok' }
    }
    // Payload hashes the password and emails the verification link.
    await payload.create({
      collection: 'residents',
      data: { ...data, accountStatus: 'pending-verification', registrationKey: key },
      overrideAccess: true,
    })
    return { status: 'ok' }
  } catch (err) {
    // Logged (without the form's contents) so a failure can be traced; the visitor sees the
    // general message.
    console.error('[register] resident registration failed:', (err as Error)?.name, (err as Error)?.message, (err as { data?: unknown })?.data ?? '')
    return fail('error')
  }
}

export async function loginResident(_prev: AccountFormState, form: FormData): Promise<AccountFormState> {
  const locale = localeOf(form)
  const fields: FieldErrors = {}
  const emailProblem = checkEmail(str(form, 'email'))
  if (emailProblem) fields.email = emailProblem
  const password = str(form, 'password')
  if (!password) fields.password = 'required'
  if (hasErrors(fields)) return invalid(fields)
  const email = tidyText(str(form, 'email')).toLowerCase()
  const payload = await getPayloadClient()
  const ipHash = await senderKey()
  // Per-address limit, on top of the per-account lockout: stops one machine guessing many accounts.
  if (await tooManyFailedLogins(payload, ipHash)) return fail('rateLimited')
  try {
    const result = await payload.login({ collection: 'residents', data: { email, password } })
    if (!result.token) return fail('error')
    await setSessionCookie(payload, result.token, result.exp)
  } catch (err) {
    await writeAudit(payload, undefined, {
      action: 'auth.login_failed',
      module: 'auth',
      targetCollection: 'residents',
      recordTitle: email,
      result: (err as { name?: string })?.name ?? 'error',
      ipHash,
      actor: { type: 'system', label: 'Website sign-in' },
    })
    return fail(loginMessage(err))
  }
  redirect(accountHref(locale, 'dashboard'))
}

/**
 * Always answers the same, at once, so the page cannot be used to find out who has an account.
 * The email then tells the owner of the address what applies: a link to choose a new password, or
 * that no account uses this address (auth/accountRequests.ts). Limited per network address.
 */
export async function requestPasswordReset(
  _prev: AccountFormState,
  form: FormData,
): Promise<AccountFormState> {
  const problem = checkEmail(str(form, 'email'))
  if (problem) return invalid({ email: problem })
  const email = tidyText(str(form, 'email')).toLowerCase()
  const incoming = await headers()
  // Only the network address travels on (it is stored as a one-way hash).
  const network = new Headers()
  for (const name of ['x-real-ip', 'x-forwarded-for']) {
    const value = incoming.get(name)
    if (value) network.set(name, value)
  }
  const payload = await getPayloadClient()
  if (await tooManyResetRequests(payload, ipHashOf(network))) return fail('rateLimited')
  later(
    () => handlePasswordResetRequest(payload, { email, language: localeOf(form), headers: network }),
    'Password reset email',
  )
  return { status: 'ok', detail: email }
}

export async function resetResidentPassword(
  _prev: AccountFormState,
  form: FormData,
): Promise<AccountFormState> {
  const locale = localeOf(form)
  const token = form.get('token')
  if (typeof token !== 'string' || !/^[a-f0-9]{20,128}$/i.test(token)) return fail('invalidLink')
  const payload = await getPayloadClient()
  // The account the link belongs to, so its own name or email is not accepted as the password.
  const owner = await payload.db
    .findOne<{ id: number; email?: string; name?: string }>({ collection: 'residents', where: { resetPasswordToken: { equals: token } } })
    .catch(() => null)
  const errors = newPasswordErrors(form, { email: owner?.email, name: owner?.name })
  if (hasErrors(errors)) return invalid(errors)
  try {
    const result = await payload.resetPassword({
      collection: 'residents',
      data: { token, password: form.get('password') as string },
      overrideAccess: true,
    })
    // Payload signs out every other session on a reset and signs this one in.
    if (result.token) await setSessionCookie(payload, result.token)
  } catch (err) {
    const status = (err as { status?: number })?.status
    return fail(status === 403 ? 'blocked' : 'invalidLink')
  }
  redirect(accountHref(locale, 'dashboard'))
}

export async function logoutResident(form: FormData): Promise<void> {
  await signOutResident()
  redirect(accountHref(localeOf(form), 'login'))
}

/** Called quietly by signed-in pages to keep an active session alive (at most once a day). */
export async function keepResidentSignedIn(): Promise<void> {
  await renewResidentSessionIfDue().catch(() => undefined)
}
