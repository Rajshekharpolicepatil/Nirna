import {
  addDataAndFileToRequest,
  APIError,
  type Endpoint,
  forgotPasswordOperation,
  headersWithCors,
} from 'payload'

import { checkEmail } from '@/utilities/accountForms'

import { assertResetAllowed, normaliseResetEmail, RESET_LIMITS_CHECKED } from './resetLimit'

/**
 * The admin's "Forgot password" (`POST /api/users/forgot-password`), replacing Payload's built-in
 * endpoint (a collection's own endpoints are matched first). Same answer as Payload's for every
 * address — whether or not it has an account — but with the network limit applied, and without
 * Payload's option to let the caller choose how long the link stays valid. The per-account limit is
 * Payload's own `minRequestInterval` (auth/resetLimit.ts).
 */
export const adminForgotPasswordEndpoint: Endpoint = {
  path: '/forgot-password',
  method: 'post',
  handler: async (req) => {
    await addDataAndFileToRequest(req)
    const email = normaliseResetEmail((req.data as { email?: unknown } | undefined)?.email)
    if (!email || checkEmail(email)) throw new APIError('Missing email.', 400, undefined, true)
    await assertResetAllowed(req)
    req.context = { ...req.context, [RESET_LIMITS_CHECKED]: true }
    try {
      await forgotPasswordOperation({
        collection: req.payload.collections.users,
        // Payload's type asks for a password here; its own endpoint also sends only the address.
        data: { email } as never,
        disableEmail: false,
        req,
      })
    } catch (err) {
      // A failed email must not tell the caller that the address has an account.
      req.payload.logger.error({ err }, 'Admin password reset request failed')
    }
    return Response.json(
      { message: req.t('general:success') },
      { headers: headersWithCors({ headers: new Headers(), req }) },
    )
  },
}
