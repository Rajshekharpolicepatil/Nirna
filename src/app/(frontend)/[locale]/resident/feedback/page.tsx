import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'

import { sendFeedback } from '@/actions/residentServices'
import { accountHref } from '@/auth/paths'
import { getSignedInResident } from '@/auth/residentSession'
import { AccountForm } from '@/components/account/AccountForm'
import { accountMetadata, accountTexts, residentUnreadCount } from '@/components/account/accountTexts'
import { AccountPanel, ResidentShell } from '@/components/account/ResidentShell'
import { categoriesFor, ownSubmissions, servicesMessages, servicesTexts } from '@/components/residentServices/data'
import { SubmissionList } from '@/components/residentServices/SubmissionList'
import { isLocale } from '@/i18n/config'
import { LIMITS } from '@/lib/residentServices/workflow'

export async function generateMetadata({ params }: PageProps<'/[locale]/resident/feedback'>) {
  const { locale } = await params
  return isLocale(locale) ? accountMetadata((await servicesTexts(locale)).feedback?.heading) : {}
}

/**
 * Panchayat feedback (Phase 2, Stage 2.2): send feedback, and see your own with its status and the
 * Panchayat's latest reply. Signed-in active residents only; everything is checked on the server.
 */
export default async function FeedbackPage({ params }: PageProps<'/[locale]/resident/feedback'>) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const resident = await getSignedInResident()
  if (!resident) redirect(accountHref(locale, 'login'))
  const [t, s, unread, categories, mine] = await Promise.all([
    accountTexts(locale),
    servicesTexts(locale),
    residentUnreadCount(resident),
    categoriesFor('feedback', locale),
    ownSubmissions(resident, { kind: 'panchayat_feedback', limit: 10 }),
  ])
  const c = s.common ?? {}
  const f = s.feedback ?? {}
  const here = `/${locale}/resident/feedback`

  return (
    <ResidentShell locale={locale} resident={resident} t={t} active="feedback" unread={unread} title={f.heading ?? ''}>
      <div className="flex flex-col gap-5">
        {f.intro && <p className="text-ink">{f.intro}</p>}
        <AccountPanel heading={f.formHeading} id="send">
          {categories.length ? (
            <AccountForm
              action={sendFeedback}
              hidden={{ language: locale }}
              fields={[
                {
                  name: 'category',
                  label: c.categoryLabel ?? '',
                  type: 'select',
                  required: true,
                  options: [{ label: c.categoryChoose ?? '', value: '' }, ...categories],
                  rule: 'required',
                },
                {
                  name: 'title',
                  label: c.titleLabel ?? '',
                  required: true,
                  maxLength: LIMITS.title.max,
                  help: c.titleHelp ?? undefined,
                  rule: 'required',
                },
                {
                  name: 'description',
                  label: c.descriptionLabel ?? '',
                  type: 'textarea',
                  rows: 6,
                  required: true,
                  maxLength: LIMITS.description.max,
                  help: c.descriptionHelp ?? undefined,
                  rule: 'required',
                },
              ]}
              submit={c.send ?? ''}
              submitting={c.sending ?? c.send ?? ''}
              messages={servicesMessages(t, s)}
              successText={c.sent ?? ''}
              successExtra={
                <Link href={here} className="text-sm font-semibold text-primary underline-offset-4 hover:underline">
                  {c.sendAnother}
                </Link>
              }
            />
          ) : (
            <p className="text-sm text-ink-muted">{f.noCategories}</p>
          )}
        </AccountPanel>
        <AccountPanel heading={f.listHeading} id="mine">
          <SubmissionList items={mine.docs as never} s={s} locale={locale} />
        </AccountPanel>
      </div>
    </ResidentShell>
  )
}
