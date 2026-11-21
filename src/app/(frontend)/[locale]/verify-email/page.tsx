import Link from 'next/link'
import { notFound } from 'next/navigation'

import { verifyEmailAction } from '@/actions/accountLinks'
import { accountHref } from '@/auth/paths'
import { AccountCard } from '@/components/account/AccountCard'
import { accountMetadata, accountTexts } from '@/components/account/accountTexts'
import { isLocale } from '@/i18n/config'

export async function generateMetadata({ params }: PageProps<'/[locale]/verify-email'>) {
  const { locale } = await params
  return isLocale(locale) ? { ...accountMetadata((await accountTexts(locale)).verify?.successHeading), referrer: 'no-referrer' as const } : {}
}

const buttonClass =
  'inline-flex h-12 items-center rounded-full bg-primary px-6 font-semibold text-primary-foreground hover:bg-primary-hover'

/**
 * The link from the verification email. Opening it only shows a button; pressing the button (a POST,
 * actions/accountLinks.ts) confirms the address and activates the account.
 */
export default async function VerifyEmailPage({ params, searchParams }: PageProps<'/[locale]/verify-email'>) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const { token, result } = await searchParams
  const t = await accountTexts(locale)
  const v = t.verify ?? {}

  if (result !== 'ok' && typeof token === 'string' && /^[a-f0-9]{20,128}$/i.test(token)) {
    return (
      <AccountCard heading={t.emailVerify?.heading ?? ''}>
        <form action={verifyEmailAction}>
          <input type="hidden" name="token" value={token} />
          <input type="hidden" name="locale" value={locale} />
          <button type="submit" className={buttonClass}>
            {t.emailVerify?.button}
          </button>
        </form>
      </AccountCard>
    )
  }
  const ok = result === 'ok'
  return (
    <AccountCard heading={(ok ? v.successHeading : v.failedHeading) ?? ''} intro={ok ? v.successText : v.failedText}>
      <Link href={accountHref(locale, ok ? 'login' : 'register')} className={buttonClass}>
        {v.continue}
      </Link>
    </AccountCard>
  )
}
