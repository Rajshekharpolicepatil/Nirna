import { notFound } from 'next/navigation'

import { resetResidentPassword } from '@/actions/account'
import { accountHref } from '@/auth/paths'
import { AccountCard } from '@/components/account/AccountCard'
import { AccountForm, FormFooterLink } from '@/components/account/AccountForm'
import { accountMessages, accountMetadata, accountTexts } from '@/components/account/accountTexts'
import { fill } from '@/email/layout'
import { isLocale } from '@/i18n/config'
import { PASSWORD_MIN } from '@/utilities/accountForms'

export async function generateMetadata({ params }: PageProps<'/[locale]/reset-password'>) {
  const { locale } = await params
  return isLocale(locale) ? accountMetadata((await accountTexts(locale)).reset?.heading) : {}
}

/** Choose a new password from the emailed link (single-use, expires). */
export default async function ResetPasswordPage({ params, searchParams }: PageProps<'/[locale]/reset-password'>) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const token = (await searchParams).token
  const t = await accountTexts(locale)
  const r = t.reset ?? {}
  if (typeof token !== 'string' || !token) {
    return (
      <AccountCard heading={r.heading ?? ''}>
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {r.invalidLink}
        </p>
        <div className="mt-4">
          <FormFooterLink label={t.forgot?.heading} href={accountHref(locale, 'forgotPassword')} />
        </div>
      </AccountCard>
    )
  }
  return (
    <AccountCard heading={r.heading ?? ''} intro={r.intro}>
      <AccountForm
        action={resetResidentPassword}
        hidden={{ language: locale, token }}
        fields={[
          {
            name: 'password',
            label: r.password ?? '',
            type: 'password',
            autoComplete: 'new-password',
            required: true,
            maxLength: 128,
            help: fill(t.register?.passwordHelp ?? '', { min: PASSWORD_MIN }),
            rule: 'newPassword',
          },
          {
            name: 'confirmPassword',
            label: r.confirmPassword ?? '',
            type: 'password',
            autoComplete: 'new-password',
            required: true,
            maxLength: 128,
            rule: 'confirmPassword',
          },
        ]}
        submit={r.submit ?? ''}
        submitting={r.submitting || r.submit || ''}
        messages={accountMessages(t)}
        footer={<FormFooterLink label={t.forgot?.heading} href={accountHref(locale, 'forgotPassword')} />}
      />
    </AccountCard>
  )
}
