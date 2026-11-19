import type { Locale } from '@/i18n/config'

/** Public account pages (all under the language prefix, e.g. /kn/login). */
export const ACCOUNT_PATHS = {
  login: '/login',
  register: '/register',
  forgotPassword: '/forgot-password',
  resetPassword: '/reset-password',
  verifyEmail: '/verify-email',
  confirmEmail: '/confirm-email',
  dashboard: '/resident/dashboard',
  profile: '/resident/profile',
} as const

/** First path segments those pages use; no CMS page may take them. */
export const ACCOUNT_PAGE_SLUGS = [
  'login',
  'register',
  'forgot-password',
  'reset-password',
  'verify-email',
  'confirm-email',
  'resident',
] as const

export const accountHref = (locale: Locale, page: keyof typeof ACCOUNT_PATHS) =>
  `/${locale}${ACCOUNT_PATHS[page]}`
