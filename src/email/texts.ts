import type { Payload, PayloadRequest } from 'payload'

import type { Locale } from '@/i18n/config'
import type { AccountText, ResidentDashboardText } from '@/payload-types'

/** Both text globals together (sign-in pages + Resident Dashboard). */
export type AccountTexts = AccountText & ResidentDashboardText

/**
 * "Account Texts" and "Resident Dashboard Texts" in one language. If a text is missing in that language the other
 * language's text is used, so a form label or an email is never blank (fill both in the admin).
 */
export async function getAccountTexts(
  payload: Payload,
  locale: Locale,
  req?: Partial<PayloadRequest>,
): Promise<AccountTexts> {
  const opts = { locale, fallbackLocale: locale === 'kn' ? ('en' as const) : ('kn' as const), depth: 0, req }
  const [account, dashboard] = await Promise.all([
    payload.findGlobal({ slug: 'account-texts', ...opts }),
    payload.findGlobal({ slug: 'resident-dashboard-texts', ...opts }),
  ])
  return { ...account, ...dashboard }
}

/** Name shown at the top of emails. */
export async function getSiteName(payload: Payload, locale: Locale, req?: Partial<PayloadRequest>) {
  const settings = await payload
    .findGlobal({ slug: 'site-settings', locale, fallbackLocale: 'en', depth: 0, req })
    .catch(() => null)
  return settings?.siteName || 'NIRNA Digital Village'
}

/** Public site address for links in emails (no trailing slash). */
export const siteUrl = () =>
  (process.env.NEXT_PUBLIC_SERVER_URL || process.env.NEXT_PUBLIC_SITE_URL || '').replace(/\/$/, '')
