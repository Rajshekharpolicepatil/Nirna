import { notFound, redirect } from 'next/navigation'

import { registerResident } from '@/actions/account'
import { accountHref } from '@/auth/paths'
import { getSignedInResident } from '@/auth/residentSession'
import { AccountCard } from '@/components/account/AccountCard'
import { AccountForm, FormFooterLink } from '@/components/account/AccountForm'
import { accountMessages, accountMetadata, accountTexts } from '@/components/account/accountTexts'
import { fill } from '@/email/layout'
import { isLocale } from '@/i18n/config'
import { PASSWORD_MIN } from '@/utilities/accountForms'

export async function generateMetadata({ params }: PageProps<'/[locale]/register'>) {
  const { locale } = await params
  return isLocale(locale) ? accountMetadata((await accountTexts(locale)).register?.heading) : {}
}

/** Resident self-registration. The account works after the email address is confirmed. */
export default async function RegisterPage({ params }: PageProps<'/[locale]/register'>) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  if (await getSignedInResident()) redirect(accountHref(locale, 'dashboard'))
  const t = await accountTexts(locale)
  const r = t.register ?? {}
  const optional = r.optional ?? ''
  return (
    <AccountCard heading={r.heading ?? ''} intro={r.intro}>
      <AccountForm
        action={registerResident}
        botCheck
        hidden={{ language: locale }}
        fields={[
          { name: 'name', label: r.name ?? '', autoComplete: 'given-name', required: true, maxLength: 120, rule: 'name' },
          { name: 'lastName', label: r.lastName ?? '', autoComplete: 'family-name', required: true, maxLength: 120, rule: 'lastName' },
          { name: 'email', label: r.email ?? '', type: 'email', autoComplete: 'email', required: true, maxLength: 254, rule: 'email' },
          { name: 'mobile', label: r.mobile ?? '', type: 'tel', autoComplete: 'tel', required: true, maxLength: 20, rule: 'requiredMobile' },
          { name: 'ward', label: r.ward ?? '', optionalLabel: optional, maxLength: 60, rule: 'ward' },
          {
            name: 'password',
            label: r.password ?? '',
            type: 'password',
            autoComplete: 'new-password',
            required: true,
            maxLength: 128,
            help: fill(r.passwordHelp ?? '', { min: PASSWORD_MIN }),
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
        successText={r.success ?? ''}
        footer={<FormFooterLink prompt={r.loginPrompt} label={r.loginLink} href={accountHref(locale, 'login')} />}
      />
    </AccountCard>
  )
}
