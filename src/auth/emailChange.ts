import { createHash, randomBytes } from 'node:crypto'

import type { Payload } from 'payload'

import { fill, renderEmail } from '@/email/layout'
import { getAccountTexts, getSiteName, siteUrl } from '@/email/texts'
import type { Locale } from '@/i18n/config'

/** A new email address must be confirmed within this time. */
export const EMAIL_CHANGE_HOURS = 24

/**
 * Sent to the account's CURRENT address when a change is asked for. Kept here rather than in
 * "Resident Dashboard Texts" because that global is at its size limit (see AccountTexts.ts); it
 * can move to a new texts global later. The new address itself is never shown.
 */
const OLD_ADDRESS_NOTICE: Record<Locale, { subject: string; heading: string; body: string; button: string; note: string }> = {
  en: {
    subject: 'Someone asked to change your account email',
    heading: 'A change of email address was requested',
    body: 'Hello {name},\n\nSomeone signed in to your NIRNA Digital Village account asked to move it to a different email address. Nothing changes unless the link sent to that address is confirmed.',
    button: 'Check my account',
    note: 'If this was not you, sign in and change your password now, and contact the Gram Panchayat office.',
  },
  kn: {
    subject: 'ನಿಮ್ಮ ಖಾತೆಯ ಇಮೇಲ್ ಬದಲಿಸಲು ವಿನಂತಿ ಬಂದಿದೆ',
    heading: 'ಇಮೇಲ್ ವಿಳಾಸ ಬದಲಾವಣೆಗೆ ವಿನಂತಿ',
    body: 'ನಮಸ್ಕಾರ {name},\n\nನಿಮ್ಮ ನಿರ್ಣಾ ಡಿಜಿಟಲ್ ಗ್ರಾಮ ಖಾತೆಯನ್ನು ಬೇರೆ ಇಮೇಲ್ ವಿಳಾಸಕ್ಕೆ ಬದಲಿಸಲು ವಿನಂತಿ ಬಂದಿದೆ. ಆ ವಿಳಾಸಕ್ಕೆ ಕಳುಹಿಸಿದ ಲಿಂಕ್ ದೃಢೀಕರಿಸದ ಹೊರತು ಏನೂ ಬದಲಾಗುವುದಿಲ್ಲ.',
    button: 'ನನ್ನ ಖಾತೆ ನೋಡಿ',
    note: 'ಇದು ನೀವಲ್ಲದಿದ್ದರೆ, ಈಗಲೇ ಲಾಗಿನ್ ಮಾಡಿ ಪಾಸ್‌ವರ್ಡ್ ಬದಲಿಸಿ ಮತ್ತು ಗ್ರಾಮ ಪಂಚಾಯತ್ ಕಚೇರಿಯನ್ನು ಸಂಪರ್ಕಿಸಿ.',
  },
}

const hash = (token: string) => createHash('sha256').update(token).digest('hex')

/**
 * Step 1 — the resident asks for a new email address. A random, single-use link goes to the NEW
 * address; only its hash is stored. Nothing changes until it is confirmed. The current address gets
 * a notice. If the new address is used by another account, nothing is sent to it (and the form says
 * the same as usual, so accounts cannot be discovered this way). The caller has already checked the
 * current password (actions/residentAccount.ts).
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
  const lang: Locale = resident.preferredLanguage === 'en' ? 'en' : 'kn'
  const siteName = await getSiteName(payload, lang)
  // Phase 1 (K6): the CURRENT address always hears about it, so the owner can act if it wasn't them.
  const n = OLD_ADDRESS_NOTICE[lang]
  await payload.sendEmail({
    to: resident.email,
    subject: n.subject,
    html: renderEmail({
      lang,
      siteName,
      heading: n.heading,
      body: fill(n.body, { name: resident.name }),
      buttonLabel: n.button,
      url: `${siteUrl()}/${lang}/resident/profile#password`,
      note: n.note,
    }),
  })
  if (taken.totalDocs > 0) return 'sent'
  const e = (await getAccountTexts(payload, lang)).emailChange ?? {}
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
 * Step 2 — the resident opens the link and presses the confirm button (a POST, so link scanners in
 * mail services that open links on their own cannot confirm it). Changes the address (if still free), clears the pending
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
