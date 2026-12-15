import { notFound } from 'next/navigation'

import { isLocale, locales } from '@/i18n/config'
import { manifestResponse } from '@/pwa/manifestResponse'

// Built once and refreshed when Site Settings or the header menu change (revalidateSite).
export const dynamic = 'force-static'
export const revalidate = 3600

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }))
}

export async function GET(_request: Request, { params }: RouteContext<'/[locale]/manifest.webmanifest'>) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  return manifestResponse(locale)
}
