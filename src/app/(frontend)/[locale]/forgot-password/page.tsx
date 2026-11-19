import { notFound } from 'next/navigation'

import { requestPasswordReset } from '@/actions/account'
import { accountHref } from '@/auth/paths'
import { AccountCard } from '@/components/account/AccountCard'
import { AccountForm, FormFooterLink } from '@/components/account/AccountForm'
import { accountMessages, accountMetadata, accountTexts } from '@/components/account/accountTexts'
import { isLocale } from '@/i18n/config'

export async function generateMetadata({ params }: PageProps<'/[locale]/forgot-password'>) {
  const { locale } = await params
  return isLocale(locale) ? accountMetadata((await accountTexts(locale)).forgot?.heading) : {}
}

/**
 * Ask for a password-reset email. The page answers the same for every address (nobody can find out
 * who has an account by typing addresses in); the email says what applies — a reset link, or that
 * no account uses the address (auth/accountRequests.ts).
 */
export default async function ForgotPasswordPage({ params }: PageProps<'/[locale]/forgot-password'>) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const t = await accountTexts(locale)
  const f = t.forgot ?? {}
  return (
    <AccountCard heading={f.heading ?? ''} intro={f.intro}>
      <AccountForm
        action={requestPasswordReset}
        hidden={{ language: locale }}
        fields={[
          { name: 'email', label: f.email ?? '', type: 'email', autoComplete: 'email', required: true, maxLength: 254, rule: 'email' },
        ]}
        submit={f.submit ?? ''}
        submitting={f.submitting || f.submit || ''}
        messages={accountMessages(t)}
        successText={f.success ?? ''}
        successExtra={
          <>
            {/* A plain link (full page load) clears the form for another address. */}
            {f.differentEmail && (
              <p className="text-center text-sm">
                <a href={accountHref(locale, 'forgotPassword')} className="font-semibold text-primary underline-offset-4 hover:underline">
                  {f.differentEmail}
                </a>
              </p>
            )}
            <FormFooterLink prompt={t.login?.registerPrompt} label={t.login?.registerLink} href={accountHref(locale, 'register')} />
            <FormFooterLink label={f.backToLogin} href={accountHref(locale, 'login')} />
          </>
        }
        footer={<FormFooterLink label={f.backToLogin} href={accountHref(locale, 'login')} />}
      />
    </AccountCard>
  )
}
