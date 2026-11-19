import { createHash, randomBytes } from 'node:crypto'

import type { Payload } from 'payload'

import { fill, renderEmail } from '@/email/layout'
import { getAccountTexts, getSiteName, siteUrl } from '@/email/texts'
import type { Locale } from '@/i18n/config'

/** A new email address must be confirmed within this time. */
export const EMAIL_CHANGE_HOURS = 24

const hash = (token: string) => createHash('sha256').update(token).digest('hex')

/**
 * Step 1 — the resident asks for a new email address. A random, single-use link goes to the NEW
 * address; only its hash is stored. Nothing changes until it is opened. If the address is used by
 * another account, nothing is sent (and the form says the same as usual, so accounts cannot be
 * discovered this way).
 */
export async function startEmailChange(
  payload: Payload,
  resident: { id: number; name: string; email: string; preferredLanguage?: string | null },
  newEmail: string,
): Promise<'sent' | 'same'> {
  if (newEmail === resident.email) return 'same'
  const taken = await payload.count({ collection: 'residents', where: { email: { equals: newEmail } }, overrideAccess: true })
  const token = randomBytes(32).toString('hex')
  await payload.update({
    collection: 'residents',
    id: resident.id,
    data: {
      emailChange: {
        newEmail,
        tokenHash: hash(token),
        expiresAt: new Date(Date.now() + EMAIL_CHANGE_HOURS * 3_600_000).toISOString(),
      },
    },
    overrideAccess: true,
  })
  if (taken.totalDocs > 0) return 'sent'
  const lang: Locale = resident.preferredLanguage === 'en' ? 'en' : 'kn'
  const [t, siteName] = await Promise.all([getAccountTexts(payload, lang), getSiteName(payload, lang)])
  const e = t.emailChange ?? {}
  await payload.sendEmail({
    to: newEmail,
    subject: e.subject || 'Confirm your new email address',
    html: renderEmail({
      lang,
      siteName,
      heading: e.heading || 'Confirm your new email address',
      body: fill(e.body || 'Hello {name},\n\nPlease confirm your new email address.', { name: resident.name }),
      buttonLabel: e.button || 'Confirm new email',
      url: `${siteUrl()}/${lang}/confirm-email?token=${token}`,
      note: fill(e.note || 'This link works once and expires in {hours} hours.', { hours: EMAIL_CHANGE_HOURS }),
    }),
  })
  return 'sent'
}

/**
 * Step 2 — the link from the email. Changes the address (if still free), clears the pending
 * change and signs the account out everywhere, so the next sign-in uses the new address.
 */
export async function confirmEmailChange(payload: Payload, token: string): Promise<boolean> {
  if (!/^[a-f0-9]{64}$/.test(token)) return false
  const resident = await payload.db.findOne<{
    id: number
    emailChange?: { newEmail?: string | null; expiresAt?: string | null } | null
  }>({ collection: 'residents', where: { 'emailChange.tokenHash': { equals: hash(token) } } })
  const pending = resident?.emailChange
  if (!resident || !pending?.newEmail || !pending.expiresAt || new Date(pending.expiresAt) < new Date()) return false
  const taken = await payload.count({ collection: 'residents', where: { email: { equals: pending.newEmail } }, overrideAccess: true })
  if (taken.totalDocs > 0) return false
  await payload.update({
    collection: 'residents',
    id: resident.id,
    data: { email: pending.newEmail, emailChange: { newEmail: null, tokenHash: null, expiresAt: null } },
    overrideAccess: true,
    context: { accountFormVerified: true },
  })
  await payload.db.updateOne({ collection: 'residents', id: resident.id, data: { sessions: [] }, returning: false })
  return true
}
