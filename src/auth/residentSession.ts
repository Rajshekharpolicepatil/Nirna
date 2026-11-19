import 'server-only'

import config from '@payload-config'
import { cookies } from 'next/headers'
import { createLocalReq, getPayload, logoutOperation, type Payload, refreshOperation } from 'payload'

import type { Resident } from '@/payload-types'

import { RESIDENT_COOKIE, RESIDENT_SIGNED_IN_STATUSES } from './residentCookie'
import { RESIDENT_HINT_COOKIE } from './residentHint'
import { RENEW_AFTER_SECONDS } from './session'

export const getPayloadClient = () => getPayload({ config })

/** Residents' own sign-in cookie — never the admin's `payload-token` (see residentCookie.ts). */
const cookieName = (_payload?: Payload) => RESIDENT_COOKIE

/**
 * The signed-in account from the sign-in cookie only. Payload's own cookie check compares the
 * browser's Origin with the configured site address, which silently fails on another address
 * (a preview link, a custom domain, a local port). These calls run only in pages and Server
 * Actions, where Next.js itself refuses cross-site requests, so the cookie alone is enough.
 */
async function authenticate(payload: Payload) {
  const token = (await cookies()).get(cookieName(payload))?.value
  if (!token) return { user: null }
  return payload.auth({ headers: new Headers({ Authorization: `JWT ${token}` }) })
}

/**
 * The signed-in resident for this request, or null. Checked on the server every time (token,
 * session still on the account, account status) — never trusted from the browser.
 */
export async function getSignedInResident(): Promise<Resident | null> {
  const payload = await getPayloadClient()
  const { user } = await authenticate(payload)
  if (!user || user.collection !== 'residents') return null
  const resident = user as unknown as Resident
  return RESIDENT_SIGNED_IN_STATUSES.has(resident.accountStatus) ? resident : null
}

/**
 * Store the sign-in in an HTTP-only cookie (Server Actions only), with the header's harmless
 * "signed in" hint next to it (same lifetime; see residentHint.ts).
 */
export async function setSessionCookie(payload: Payload, token: string, exp?: number) {
  const jar = await cookies()
  const common = {
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    ...(exp && { expires: new Date(exp * 1000) }),
  }
  jar.set(cookieName(payload), token, { ...common, httpOnly: true })
  jar.set(RESIDENT_HINT_COOKIE, '1', { ...common, httpOnly: false })
}

export async function clearSessionCookie(payload: Payload) {
  const jar = await cookies()
  jar.delete(cookieName(payload))
  jar.delete(RESIDENT_HINT_COOKIE)
}

/** Issue and expiry times of the current sign-in token (read after Payload has verified it). */
async function tokenTimes(payload: Payload): Promise<{ iat?: number; exp?: number } | null> {
  const token = (await cookies()).get(cookieName(payload))?.value
  const part = token?.split('.')[1]
  if (!part) return null
  try {
    return JSON.parse(Buffer.from(part, 'base64url').toString('utf8')) as { iat?: number; exp?: number }
  } catch {
    return null
  }
}

/**
 * Keep an active resident signed in: renew the 7-day session at most once a day, so it only
 * ends after 7 days without a visit (and the database is written to at most daily). Also restores
 * the header's "signed in" hint if it is missing (e.g. signed in before the hint existed).
 */
export async function renewResidentSessionIfDue(): Promise<void> {
  const payload = await getPayloadClient()
  const { user } = await authenticate(payload)
  if (!user || user.collection !== 'residents') return
  const times = await tokenTimes(payload)
  const age = typeof times?.iat === 'number' ? Math.floor(Date.now() / 1000) - times.iat : null
  if (age === null || age < RENEW_AFTER_SECONDS) {
    const jar = await cookies()
    if (!jar.get(RESIDENT_HINT_COOKIE) && typeof times?.exp === 'number') {
      jar.set(RESIDENT_HINT_COOKIE, '1', {
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        expires: new Date(times.exp * 1000),
      })
    }
    return
  }
  const req = await createLocalReq({ user }, payload)
  const result = await refreshOperation({ collection: payload.collections.residents, req })
  if (result.refreshedToken) await setSessionCookie(payload, result.refreshedToken, result.exp)
}

/** Sign out: remove this session from the account (server-side) and the cookie. */
export async function signOutResident(): Promise<void> {
  const payload = await getPayloadClient()
  const { user } = await authenticate(payload)
  if (user && user.collection === 'residents') {
    const req = await createLocalReq({ user }, payload)
    await logoutOperation({ collection: payload.collections.residents, req }).catch((err) =>
      payload.logger.warn({ err }, 'Resident sign-out could not remove the session'),
    )
  }
  await clearSessionCookie(payload)
}
