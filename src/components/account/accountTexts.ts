import 'server-only'

import type { Metadata } from 'next'
import { cache } from 'react'

import { getPayloadClient } from '@/auth/residentSession'
import { fill } from '@/email/layout'
import { getAccountTexts } from '@/email/texts'
import type { Locale } from '@/i18n/config'
import type { AccountTexts as AccountText } from '@/email/texts'
import { type AccountMessage, PASSWORD_MIN } from '@/utilities/accountForms'

/** "Account Texts" for one language (once per request). */
export const accountTexts = cache(async (locale: Locale) => getAccountTexts(await getPayloadClient(), locale))

/** Message codes → CMS wording, with {min} filled in. */
export const accountMessages = (t: AccountText): Partial<Record<AccountMessage, string>> => {
  const m = t.messages ?? {}
  const out: Partial<Record<AccountMessage, string>> = {}
  for (const [key, value] of Object.entries(m)) {
    if (typeof value === 'string' && value) out[key as AccountMessage] = fill(value, { min: PASSWORD_MIN })
  }
  if (t.reset?.invalidLink) out.invalidLink = t.reset.invalidLink
  // The password eye button's spoken labels (every password box uses the same two words).
  out.showPassword = t.login?.showPassword || 'Show password'
  out.hidePassword = t.login?.hidePassword || 'Hide password'
  const p = t.profile ?? {}
  if (p.saved) out.saved = p.saved
  if (p.emailSent) out.emailSent = p.emailSent
  if (p.passwordChanged) out.passwordChanged = p.passwordChanged
  if (p.wrongPassword) out.wrongPassword = p.wrongPassword
  return out
}

/** The resident's own notifications, newest first (read with their own access rights). */
export async function residentNotifications(resident: { id: number }, limit: number, page = 1) {
  const payload = await getPayloadClient()
  return payload.find({
    collection: 'notifications',
    where: { recipientResident: { equals: resident.id } },
    sort: '-createdAt',
    limit,
    page,
    depth: 0,
    overrideAccess: false,
    user: { ...resident, collection: 'residents' } as never,
  })
}

/** How many of the resident's own notifications are still unread. */
export async function residentUnreadCount(resident: { id: number }) {
  const payload = await getPayloadClient()
  const { totalDocs } = await payload.count({
    collection: 'notifications',
    where: { and: [{ recipientResident: { equals: resident.id } }, { readAt: { exists: false } }] },
    overrideAccess: false,
    user: { ...resident, collection: 'residents' } as never,
  })
  return totalDocs
}

/** Account pages are personal: never indexed by search engines. */
export const accountMetadata = (title?: string | null): Metadata => ({
  title: title || undefined,
  robots: { index: false, follow: false },
})
