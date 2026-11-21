import Link from 'next/link'
import { notFound } from 'next/navigation'

import { confirmEmailChangeAction } from '@/actions/accountLinks'
import { accountHref } from '@/auth/paths'
import { AccountCard } from '@/components/account/AccountCard'
import { accountMetadata, accountTexts } from '@/components/account/accountTexts'
import { isLocale } from '@/i18n/config'

export async function generateMetadata({ params }: PageProps<'/[locale]/confirm-email'>) {
  const { locale } = await params
  return isLocale(locale) ? { ...accountMetadata((await accountTexts(locale)).profile?.emailHeading), referrer: 'no-referrer' as const } : {}
}

const buttonClass =
  'inline-flex h-12 items-center rounded-full bg-primary px-6 font-semibold text-primary-foreground hover:bg-primary-hover'

/**
 * The link sent to a NEW email address. Opening it only shows a button; pressing the button (a POST,
 * actions/accountLinks.ts) confirms the address and signs the account out everywhere.
 */
export default async function ConfirmEmailPage({ params, searchParams }: PageProps<'/[locale]/confirm-email'>) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const { token, result } = await searchParams
  const t = await accountTexts(locale)
  const heading = t.profile?.emailHeading ?? ''

  if (result !== 'ok' && typeof token === 'string' && /^[a-f0-9]{64}$/.test(token)) {
    return (
      <AccountCard heading={heading} intro={t.emailChange?.heading}>
        <form action={confirmEmailChangeAction}>
          <input type="hidden" name="token" value={token} />
          <input type="hidden" name="locale" value={locale} />
          <button type="submit" className={buttonClass}>
            {t.emailChange?.button}
          </button>
        </form>
      </AccountCard>
    )
  }
  return (
    <AccountCard heading={heading} intro={result === 'ok' ? t.profile?.emailChanged : t.profile?.emailLinkInvalid}>
      <Link href={accountHref(locale, 'login')} className={buttonClass}>
        {t.verify?.continue}
      </Link>
    </AccountCard>
  )
}
