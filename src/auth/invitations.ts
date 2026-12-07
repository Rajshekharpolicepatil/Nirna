import { randomBytes } from 'node:crypto'

import type { Payload, PayloadRequest } from 'payload'

import { roles } from '@/access/roles'
import { fill, renderEmail } from '@/email/layout'
import { writeAudit } from '@/lib/audit'
import { getAccountTexts, getSiteName, siteUrl } from '@/email/texts'
import type { User } from '@/payload-types'

/** Invitation links stay valid this long. */
export const INVITATION_HOURS = 72

/** A long random secret (temporary passwords nobody will ever know). */
export const randomSecret = () => randomBytes(32).toString('base64url')

/**
 * Is this new admin account an INVITATION? True when someone signed in creates it with “Email an
 * invitation instead” ticked, and it is not the very first account. Then whatever password was typed
 * is thrown away and replaced by `randomSecret()` (Users.ts), and the person sets their real password
 * from the invitation link — where the full password rule applies. Without the tick, the typed
 * password is the account's password (User Management spec §7). One definition, used by both places
 * so they always agree.
 */
export async function isInvitationCreate(req: PayloadRequest, data: Record<string, unknown> | undefined): Promise<boolean> {
  if (!req.user || data?.sendInvitation !== true) return false
  const { totalDocs } = await req.payload.count({ collection: 'users', req })
  return totalDocs > 0
}

/**
 * Email an invitation to set a password (staff and reporters). Reuses Payload's own
 * password-reset token: random, stored only on the account, single-use (it is cleared when the
 * password is set), with an expiry — and sending a new invitation replaces the old token, so an
 * earlier link stops working. The link opens Payload's own "set new password" screen; after
 * that the account signs in and becomes Active (see Users → afterLogin).
 */
export async function sendInvitation(
  payload: Payload,
  user: Pick<User, 'id' | 'email' | 'name' | 'role'>,
  req?: Partial<PayloadRequest>,
): Promise<void> {
  const token = await payload.forgotPassword({
    collection: 'users',
    data: { email: user.email },
    disableEmail: true,
    expiration: INVITATION_HOURS * 60 * 60 * 1000,
    req,
  })
  if (!token) throw new Error('No invitation token was created.')

  const [t, siteName] = await Promise.all([getAccountTexts(payload, 'en', req), getSiteName(payload, 'en', req)])
  const e = t.emailInvitation ?? {}
  const role = roles.find((r) => r.value === user.role)?.label ?? user.role ?? ''
  const url = `${siteUrl()}/admin/reset/${token}`
  await payload.sendEmail({
    to: user.email,
    subject: e.subject || `Your ${siteName} account`,
    html: renderEmail({
      lang: 'en',
      siteName,
      heading: e.heading || 'You have been invited',
      body: fill(e.body || 'Hello {name},\n\nAn account has been created for you ({role}). Choose your password to start.', {
        name: user.name ?? '',
        role,
      }),
      buttonLabel: e.button || 'Set my password',
      url,
      note: fill(e.note || 'This link works once and expires in {hours} hours.', { hours: INVITATION_HOURS }),
    }),
  })
  await payload.update({
    collection: 'users',
    id: user.id,
    data: { invitationSentAt: new Date().toISOString() },
    overrideAccess: true,
    req,
  })
  await writeAudit(payload, req, {
    action: 'account.invited',
    module: 'accounts',
    targetCollection: 'users',
    recordId: user.id,
    recordTitle: `${user.name ?? ''} <${user.email}>`,
    result: `link valid ${INVITATION_HOURS} h`,
  })
}
