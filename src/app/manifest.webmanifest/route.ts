import { defaultLocale } from '@/i18n/config'
import { manifestResponse } from '@/pwa/manifestResponse'

/** `/manifest.webmanifest`: the default language's manifest, for tools that look here. */
export const dynamic = 'force-static'
export const revalidate = 3600

export function GET() {
  return manifestResponse(defaultLocale)
}
