import {
  addDataAndFileToRequest,
  APIError,
  type Endpoint,
  generateExpiredPayloadCookie,
  generatePayloadCookie,
  headersWithCors,
  loginOperation,
  parseCookies,
  logoutOperation,
  type PayloadRequest,
  refreshOperation,
  resetPasswordOperation,
} from 'payload'

import { defaultLocale, isLocale } from '@/i18n/config'
import { checkEmail } from '@/utilities/accountForms'

import { RESIDENT_HINT_COOKIE } from './residentHint'
import { assertResetAllowed, normaliseResetEmail } from './resetLimit'

/**
 * Residents and admin accounts must never share a sign-in cookie. Payload 3.93 uses ONE cookie
 * name for every login collection (`<cookiePrefix>-token`, i.e. `payload-token`), so a resident
 * signing in would replace a staff member's admin session in the same browser, and the other way
 * round.
 *
 * - Staff, reporters, Super Admin (Users): Payload's own `payload-token` — the admin is untouched.
 * - Residents: their own cookie, `nirna-resident-token`. Payload's own cookie reading never sees
 *   it; the website reads it and hands the token to Payload for the usual server-side checks.
 */
export const RESIDENT_COOKIE_PREFIX = 'nirna-resident'
export const RESIDENT_COOKIE = `${RESIDENT_COOKIE_PREFIX}-token`

/** Account statuses that may use the Resident Dashboard. */
export const RESIDENT_SIGNED_IN_STATUSES = new Set(['active', 'deletion-requested'])

/**
 * Cookie attributes for both account types: HttpOnly is always set by Payload; Secure in
 * production (Payload's default is `false`); SameSite=Lax; no Domain (this host only).
 */
export const authCookieSettings = {
  sameSite: 'Lax' as const,
  secure: process.env.NODE_ENV === 'production',
}

const residents = (req: PayloadRequest) => req.payload.collections.residents

const residentCookie = (req: PayloadRequest, token?: string) =>
  generatePayloadCookie({
    collectionAuthConfig: residents(req).config.auth,
    cookiePrefix: RESIDENT_COOKIE_PREFIX,
    token: token ?? '',
  })

/** The header's harmless "signed in" hint (residentHint.ts), set and removed with the sign-in cookie. */
const hintCookie = (req: PayloadRequest, signedIn: boolean) => {
  const secure = authCookieSettings.secure ? '; Secure' : ''
  if (!signedIn) return `${RESIDENT_HINT_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax${secure}`
  const seconds = residents(req).config.auth.tokenExpiration
  return `${RESIDENT_HINT_COOKIE}=1; Path=/; Max-Age=${seconds}; SameSite=Lax${secure}`
}

const json = (req: PayloadRequest, body: unknown, setCookie?: string, status = 200, hint?: boolean) => {
  const headers = new Headers()
  if (setCookie) headers.append('Set-Cookie', setCookie)
  if (setCookie && hint !== undefined) headers.append('Set-Cookie', hintCookie(req, hint))
  return Response.json(body, { headers: headersWithCors({ headers, req }), status })
}

/**
 * Payload's own sign-in endpoints for Residents (login, logout, refresh, reset password) — the
 * same operations and responses as Payload's built-in handlers, but with the RESIDENT cookie.
 * A collection's own endpoints are matched before Payload's built-in ones.
 */
export const residentAuthEndpoints: Endpoint[] = [
  {
    path: '/login',
    method: 'post',
    handler: async (req) => {
      // Custom endpoints read the request body themselves.
      await addDataAndFileToRequest(req)
      const data = (req.data ?? {}) as { email?: unknown; password?: unknown }
      const result = await loginOperation({
        collection: residents(req),
        data: {
          email: typeof data.email === 'string' ? data.email : '',
          password: typeof data.password === 'string' ? data.password : '',
        },
        req,
      })
      return json(req, { message: req.t('authentication:passed'), ...result }, residentCookie(req, result.token), 200, true)
    },
  },
  {
    path: '/logout',
    method: 'post',
    handler: async (req) => {
      const done = await logoutOperation({
        allSessions: req.searchParams.get('allSessions') === 'true',
        collection: residents(req),
        req,
      })
      if (!done) return json(req, { message: req.t('error:logoutFailed') }, undefined, 400)
      const expired = generateExpiredPayloadCookie({
        collectionAuthConfig: residents(req).config.auth,
        cookiePrefix: RESIDENT_COOKIE_PREFIX,
      })
      return json(req, { message: req.t('authentication:logoutSuccessful') }, expired, 200, false)
    },
  },
  {
    path: '/refresh-token',
    method: 'post',
    handler: async (req) => {
      const result = await refreshOperation({ collection: residents(req), req })
      return json(
        req,
        { message: req.t('authentication:tokenRefreshSuccessful'), ...result },
        result.setCookie ? residentCookie(req, result.refreshedToken) : undefined,
        200,
        true,
      )
    },
  },
  {
    path: '/reset-password',
    method: 'post',
    handler: async (req) => {
      await addDataAndFileToRequest(req)
      const data = (req.data ?? {}) as { password?: unknown; token?: unknown }
      const result = await resetPasswordOperation({
        collection: residents(req),
        data: {
          password: typeof data.password === 'string' ? data.password : '',
          token: typeof data.token === 'string' ? data.token : '',
        },
        req,
      })
      return json(
        req,
        { message: req.t('authentication:passwordResetSuccessfully'), ...result },
        residentCookie(req, result.token),
        200,
        true,
      )
    },
  },
  {
    // The website's "Forgot password", reached directly (`POST /api/residents/forgot-password`, which
    // replaces Payload's built-in endpoint). Exactly what the website form does — the same limits and
    // the same emails (a reset link, or a note that no account uses the address) — and the same
    // answer for every address.
    path: '/forgot-password',
    method: 'post',
    handler: async (req) => {
      await addDataAndFileToRequest(req)
      const email = normaliseResetEmail((req.data as { email?: unknown } | undefined)?.email)
      if (!email || checkEmail(email)) throw new APIError('Missing email.', 400, undefined, true)
      await assertResetAllowed(req)
      const { handlePasswordResetRequest } = await import('./accountRequests')
      try {
        await handlePasswordResetRequest(req.payload, {
          email,
          language: isLocale(req.locale) ? req.locale : defaultLocale,
          headers: req.headers,
        })
      } catch (err) {
        // A failed email must not tell the caller that the address has an account.
        req.payload.logger.error({ err }, 'Resident password reset request failed')
      }
      return json(req, { message: req.t('general:success') })
    },
  },
  {
    // For the page header: is this browser's resident sign-in still valid, and how many of the
    // resident's notices are unread? Nothing else about the account is returned.
    path: '/account-summary',
    method: 'get',
    handler: async (req) => {
      const reply = (body: { signedIn: boolean; unread?: number }) =>
        Response.json(body, { headers: headersWithCors({ headers: new Headers({ 'Cache-Control': 'private, no-store' }), req }) })
      const token = parseCookies(req.headers).get(RESIDENT_COOKIE)
      if (!token) return reply({ signedIn: false })
      const { user } = await req.payload
        .auth({ headers: new Headers({ Authorization: `JWT ${token}` }) })
        .catch(() => ({ user: null }))
      const status = (user as { accountStatus?: string } | null)?.accountStatus ?? ''
      if (!user || user.collection !== 'residents' || !RESIDENT_SIGNED_IN_STATUSES.has(status)) return reply({ signedIn: false })
      const { totalDocs } = await req.payload.count({
        collection: 'notifications',
        where: { and: [{ recipientResident: { equals: user.id } }, { readAt: { exists: false } }] },
        overrideAccess: true,
        req,
      })
      return reply({ signedIn: true, unread: totalDocs })
    },
  },
]
