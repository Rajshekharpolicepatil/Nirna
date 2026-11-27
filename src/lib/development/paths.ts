import type { Locale } from '@/i18n/config'

/** Public addresses of the Development pages (decision D15). */
export const projectsPath = (locale: Locale) => `/${locale}/development/projects`
export const projectPath = (locale: Locale, reference: string) => `/${locale}/development/projects/${reference}`
