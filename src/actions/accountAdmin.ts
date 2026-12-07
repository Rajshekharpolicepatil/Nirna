'use server'

import { revalidatePath } from 'next/cache'

import { type AccountCollection, resendResidentVerification, revokeSessions } from '@/auth/accountAdmin'
import { asSuperAdmin } from '@/auth/adminSession'
import { sendInvitation } from '@/auth/invitations'
import { roles } from '@/access/roles'
import { applyPresetRows, describeRows } from '@/lib/accounts/presets'
import { writeAudit } from '@/lib/audit'
import type { User } from '@/payload-types'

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

// --- Permission presets on an existing account (spec §6: review before saving) --------------------

export type PresetPreview = {
  ok: boolean
  message?: string
  presets?: { id: number; name: string }[]
  previous?: { role: string; rows: string[] }
  defaults?: { role: string; rows: string[] }
  final?: { role: string; rows: string[] }
}

const roleLabel = (role: unknown) => roles.find((r) => r.value === role)?.label ?? String(role ?? '')

/**
 * What applying a preset would do to this account: the current permissions, the preset's defaults
 * and the result (the preset's rows, keeping records already selected for the same module).
 * Nothing is saved. Without `presetId`, only the list of presets is returned.
 */
export async function previewPresetAction(userId: number, presetId?: number): Promise<PresetPreview> {
  const ctx = await asSuperAdmin()
  if (!ctx) return denied
  if (!validId(userId) || (presetId !== undefined && !validId(presetId))) return { ok: false, message: 'Unknown account.' }
  try {
    const presets = await ctx.payload.find({
      collection: 'permission-presets',
      depth: 0,
      limit: 100,
      sort: 'name',
      overrideAccess: false,
      user: ctx.user,
    })
    const list = presets.docs.map((p) => ({ id: p.id, name: p.name }))
    if (presetId === undefined) return { ok: true, presets: list }
    const [account, preset] = await Promise.all([
      ctx.payload.findByID({ collection: 'users', id: userId, depth: 0, overrideAccess: false, user: ctx.user }),
      ctx.payload.findByID({ collection: 'permission-presets', id: presetId, depth: 0, overrideAccess: false, user: ctx.user }),
    ])
    const final = preset.role === 'staff' ? applyPresetRows(account.permissions, preset.permissions) : []
    return {
      ok: true,
      presets: list,
      previous: { role: roleLabel(account.role), rows: describeRows(account.role === 'staff' ? account.permissions : []) },
      defaults: { role: roleLabel(preset.role), rows: describeRows(preset.permissions) },
      final: { role: roleLabel(preset.role), rows: describeRows(final) },
    }
  } catch {
    return { ok: false, message: 'The preset could not be loaded.' }
  }
}

/** Apply a preset to an existing account (after the review above). Recorded in the Audit Log. */
export async function applyPresetAction(userId: number, presetId: number): Promise<AccountActionResult> {
  const ctx = await asSuperAdmin()
  if (!ctx) return denied
  if (!validId(userId) || !validId(presetId)) return { ok: false, message: 'Unknown account.' }
  try {
    const [account, preset] = await Promise.all([
      ctx.payload.findByID({ collection: 'users', id: userId, depth: 0, overrideAccess: false, user: ctx.user }),
      ctx.payload.findByID({ collection: 'permission-presets', id: presetId, depth: 0, overrideAccess: false, user: ctx.user }),
    ])
    await ctx.payload.update({
      collection: 'users',
      id: userId,
      data: {
        role: preset.role,
        permissions: (preset.role === 'staff' ? applyPresetRows(account.permissions, preset.permissions) : []) as User['permissions'],
        permissionPreset: preset.id,
      },
      // Access was checked above (an active Super Admin, reading both records as themself); the
      // preset field itself is read-only in the form, so it is written here on purpose. The usual
      // account rules still run (e.g. the last Super Admin cannot be demoted).
      overrideAccess: true,
      user: ctx.user,
      context: { presetApplied: preset.name },
    })
    return done(`“${preset.name}” applied. Review the permissions below; you can still change any switch.`)
  } catch (err) {
    const message = err instanceof Error && err.message ? err.message : 'The preset could not be applied.'
    return { ok: false, message }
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
