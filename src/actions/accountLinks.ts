'use server'

import { redirect } from 'next/navigation'

import { confirmEmailChange } from '@/auth/emailChange'
import { getPayloadClient } from '@/auth/residentSession'
import { verifyResidentEmail } from '@/auth/verifyResident'
import { defaultLocale, isLocale } from '@/i18n/config'

/**
 * Phase 1 (K13): the links in account emails only OPEN a page; the change happens when the person
 * presses its button (a POST). Mail services and link scanners that open links on their own can no
 * longer verify an account or move it to a new address. Next.js checks that server-action POSTs come
 * from this site.
 */
const field = (form: FormData, name: string) => {
  const v = form.get(name)
  return typeof v === 'string' ? v : ''
}
const localeOf = (form: FormData) => {
  const l = field(form, 'locale')
  return isLocale(l) ? l : defaultLocale
}

export async function confirmEmailChangeAction(form: FormData): Promise<never> {
  const ok = await confirmEmailChange(await getPayloadClient(), field(form, 'token'))
  redirect(`/${localeOf(form)}/confirm-email?result=${ok ? 'ok' : 'invalid'}`)
}

export async function verifyEmailAction(form: FormData): Promise<never> {
  const ok = await verifyResidentEmail(field(form, 'token'))
  redirect(`/${localeOf(form)}/verify-email?result=${ok ? 'ok' : 'invalid'}`)
}
