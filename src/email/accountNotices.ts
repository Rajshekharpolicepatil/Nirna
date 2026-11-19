import type { Payload } from 'payload'

import { accountHref } from '@/auth/paths'
import type { Locale } from '@/i18n/config'

import { fill, renderEmail } from './layout'
import { getAccountTexts, getSiteName, siteUrl } from './texts'

/**
 * The two "answer by email" notices of the public account forms. The page shows the same message
 * for every address (so nobody can find out who has an account by typing addresses in); only the
 * owner of the mailbox learns the answer. Wording from the CMS ("Account Texts → Emails").
 */

/** Asked for a password reset, but no resident account uses this address. */
export async function sendNoAccountEmail(payload: Payload, { email, language }: { email: string; language: Locale }) {
  const [t, siteName] = await Promise.all([getAccountTexts(payload, language), getSiteName(payload, language)])
  const e = t.emailNoAccount ?? {}
  await payload.sendEmail({
    to: email,
    subject: e.subject || 'No account uses this email address',
    html: renderEmail({
      lang: language,
      siteName,
      heading: e.heading || 'No account with this email address',
      body:
        e.body ||
        'Hello,\n\nSomeone asked to reset the password of a resident account for this email address, but no account uses it. If you meant to create an account, use the button below.',
      buttonLabel: e.button || 'Create an account',
      url: `${siteUrl()}${accountHref(language, 'register')}`,
      note: e.note || undefined,
    }),
  })
}

/** Tried to register again with an address that already has a (confirmed) account. */
export async function sendAlreadyRegisteredEmail(
  payload: Payload,
  { email, name, language }: { email: string; name: string; language: Locale },
) {
  const [t, siteName] = await Promise.all([getAccountTexts(payload, language), getSiteName(payload, language)])
  const e = t.emailAlreadyRegistered ?? {}
  await payload.sendEmail({
    to: email,
    subject: e.subject || 'You already have an account',
    html: renderEmail({
      lang: language,
      siteName,
      heading: e.heading || 'You already have an account',
      body: fill(
        e.body || 'Hello {name},\n\nSomeone tried to register a new account with this email address. You already have one, so nothing was changed.',
        { name },
      ),
      buttonLabel: e.button || 'Sign in',
      url: `${siteUrl()}${accountHref(language, 'login')}`,
      note: e.note || undefined,
    }),
  })
}
