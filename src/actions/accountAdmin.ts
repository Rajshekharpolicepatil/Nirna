'use server'

import { revalidatePath } from 'next/cache'

import { type AccountCollection, resendResidentVerification, revokeSessions } from '@/auth/accountAdmin'
import { asSuperAdmin } from '@/auth/adminSession'
import { sendInvitation } from '@/auth/invitations'
import { writeAudit } from '@/lib/audit'

/**
 * Account actions in the "⋮" menu of a User or Resident (Super Admin only). Every action
 * re-checks on the server that an active Super Admin is asking. Nothing secret is returned.
 */
export type AccountActionResult = { ok: boolean; message: string }

const denied: AccountActionResult = { ok: false, message: 'Only the Super Admin can do this.' }
const isCollection = (c: unknown): c is AccountCollection => c === 'users' || c === 'residents'
const validId = (id: unknown): id is number => Number.isInteger(id) && (id as number) > 0
const done = (message: string): AccountActionResult => {
  revalidatePath('/admin', 'layout')
  return { ok: true, message }
}

export async function resendInvitationAction(id: number): Promise<AccountActionResult> {
  const ctx = await asSuperAdmin()
  if (!ctx) return denied
  if (!validId(id)) return { ok: false, message: 'Unknown account.' }
  try {
    const user = await ctx.payload.findByID({ collection: 'users', id, depth: 0, overrideAccess: false, user: ctx.user })
    if (user.accountStatus !== 'invited') return { ok: false, message: 'This person has already accepted their invitation.' }
    await sendInvitation(ctx.payload, user)
    return done('A new invitation was sent. The previous link no longer works.')
  } catch {
    return { ok: false, message: 'The invitation could not be sent.' }
  }
}

export async function sendPasswordResetAction(collection: AccountCollection, id: number): Promise<AccountActionResult> {
  const ctx = await asSuperAdmin()
  if (!ctx) return denied
  if (!isCollection(collection) || !validId(id)) return { ok: false, message: 'Unknown account.' }
  try {
    const account = await ctx.payload.findByID({ collection, id, depth: 0, overrideAccess: false, user: ctx.user })
    const token = await ctx.payload.forgotPassword({ collection, data: { email: account.email } })
    // Payload sends at most one reset link per account every 20 minutes (auth/resetLimit.ts).
    if (!token) {
      return { ok: false, message: 'A password-reset email went to this account less than 20 minutes ago. Please wait before sending another.' }
    }
    return done('A password-reset email was sent. Nobody, including you, sees the password.')
  } catch {
    return { ok: false, message: 'The email could not be sent. Wait a minute and try again.' }
  }
}

export async function signOutEverywhereAction(collection: AccountCollection, id: number): Promise<AccountActionResult> {
  const ctx = await asSuperAdmin()
  if (!ctx) return denied
  if (!isCollection(collection) || !validId(id)) return { ok: false, message: 'Unknown account.' }
  try {
    // Reading it as the Super Admin checks the account exists and may be managed.
    await ctx.payload.findByID({ collection, id, depth: 0, overrideAccess: false, user: ctx.user })
    await revokeSessions(ctx.payload, collection, id)
    await writeAudit(ctx.payload, { user: ctx.user } as never, {
      action: 'account.sessions_revoked',
      module: collection === 'users' ? 'accounts' : 'residents',
      targetCollection: collection,
      recordId: id,
    })
    return done('Signed out everywhere. They must sign in again.')
  } catch {
    return { ok: false, message: 'Could not sign this account out.' }
  }
}

export async function resendVerificationAction(id: number): Promise<AccountActionResult> {
  const ctx = await asSuperAdmin()
  if (!ctx) return denied
  if (!validId(id)) return { ok: false, message: 'Unknown resident.' }
  try {
    const result = await resendResidentVerification(ctx.payload, id)
    return result === 'sent' ? done('A new verification email was sent.') : { ok: false, message: 'This email address is already verified.' }
  } catch {
    return { ok: false, message: 'The email could not be sent.' }
  }
}
