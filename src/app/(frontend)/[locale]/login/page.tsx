import { notFound, redirect } from 'next/navigation'

import { loginResident } from '@/actions/account'
import { accountHref } from '@/auth/paths'
import { getSignedInResident } from '@/auth/residentSession'
import { AccountCard } from '@/components/account/AccountCard'
import { AccountForm, FormFooterLink } from '@/components/account/AccountForm'
import { accountMessages, accountMetadata, accountTexts } from '@/components/account/accountTexts'
import { isLocale } from '@/i18n/config'

export async function generateMetadata({ params }: PageProps<'/[locale]/login'>) {
  const { locale } = await params
  return isLocale(locale) ? accountMetadata((await accountTexts(locale)).login?.heading) : {}
}

/** Resident sign in (email + password). Staff and reporters use /admin. */
export default async function LoginPage({ params }: PageProps<'/[locale]/login'>) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  if (await getSignedInResident()) redirect(accountHref(locale, 'dashboard'))
  const t = await accountTexts(locale)
  const l = t.login ?? {}
  return (
    <AccountCard heading={l.heading ?? ''} intro={l.intro}>
      <AccountForm
        action={loginResident}
        hidden={{ language: locale }}
        fields={[
          { name: 'email', label: l.email ?? '', type: 'email', autoComplete: 'email', required: true, maxLength: 254, rule: 'email' },
          { name: 'password', label: l.password ?? '', type: 'password', autoComplete: 'current-password', required: true, maxLength: 128, rule: 'required' },
        ]}
        submit={l.submit ?? ''}
        submitting={l.submitting || l.submit || ''}
        messages={accountMessages(t)}
        footer={
          <>
            <FormFooterLink label={l.forgotLink} href={accountHref(locale, 'forgotPassword')} />
            <FormFooterLink prompt={l.registerPrompt} label={l.registerLink} href={accountHref(locale, 'register')} />
          </>
        }
      />
    </AccountCard>
  )
}
