import Link from 'next/link'
import { notFound } from 'next/navigation'

import { confirmEmailChange } from '@/auth/emailChange'
import { accountHref } from '@/auth/paths'
import { getPayloadClient } from '@/auth/residentSession'
import { AccountCard } from '@/components/account/AccountCard'
import { accountMetadata, accountTexts } from '@/components/account/accountTexts'
import { isLocale } from '@/i18n/config'

export async function generateMetadata({ params }: PageProps<'/[locale]/confirm-email'>) {
  const { locale } = await params
  return isLocale(locale) ? accountMetadata((await accountTexts(locale)).profile?.emailHeading) : {}
}

/** The link sent to a NEW email address: confirms it and signs the account out everywhere. */
export default async function ConfirmEmailPage({ params, searchParams }: PageProps<'/[locale]/confirm-email'>) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const token = (await searchParams).token
  const ok = typeof token === 'string' && (await confirmEmailChange(await getPayloadClient(), token))
  const t = await accountTexts(locale)
  return (
    <AccountCard heading={t.profile?.emailHeading ?? ''} intro={ok ? t.profile?.emailChanged : t.profile?.emailLinkInvalid}>
      <Link
        href={accountHref(locale, 'login')}
        className="inline-flex h-12 items-center rounded-full bg-primary px-6 font-semibold text-primary-foreground hover:bg-primary-hover"
      >
        {t.verify?.continue}
      </Link>
    </AccountCard>
  )
}
