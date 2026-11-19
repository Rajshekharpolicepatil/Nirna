import Link from 'next/link'
import { notFound } from 'next/navigation'

import { accountHref } from '@/auth/paths'
import { verifyResidentEmail } from '@/auth/verifyResident'
import { AccountCard } from '@/components/account/AccountCard'
import { accountMetadata, accountTexts } from '@/components/account/accountTexts'
import { isLocale } from '@/i18n/config'

export async function generateMetadata({ params }: PageProps<'/[locale]/verify-email'>) {
  const { locale } = await params
  return isLocale(locale) ? accountMetadata((await accountTexts(locale)).verify?.successHeading) : {}
}

/** The link from the verification email: confirms the address and activates the account. */
export default async function VerifyEmailPage({ params, searchParams }: PageProps<'/[locale]/verify-email'>) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const token = (await searchParams).token
  const ok = typeof token === 'string' && (await verifyResidentEmail(token))
  const v = (await accountTexts(locale)).verify ?? {}
  return (
    <AccountCard heading={(ok ? v.successHeading : v.failedHeading) ?? ''} intro={ok ? v.successText : v.failedText}>
      <Link
        href={accountHref(locale, ok ? 'login' : 'register')}
        className="inline-flex h-12 items-center rounded-full bg-primary px-6 font-semibold text-primary-foreground hover:bg-primary-hover"
      >
        {v.continue}
      </Link>
    </AccountCard>
  )
}
