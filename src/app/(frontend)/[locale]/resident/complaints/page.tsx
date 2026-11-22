import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'

import { sendComplaint } from '@/actions/residentServices'
import { accountHref } from '@/auth/paths'
import { getSignedInResident } from '@/auth/residentSession'
import { AccountForm } from '@/components/account/AccountForm'
import { accountMetadata, accountTexts, residentUnreadCount } from '@/components/account/accountTexts'
import { AccountPanel, ResidentShell } from '@/components/account/ResidentShell'
import { categoriesFor, complaintsTexts, ownSubmissions, servicesMessages, servicesTexts } from '@/components/residentServices/data'
import { SubmissionList } from '@/components/residentServices/SubmissionList'
import { isLocale } from '@/i18n/config'
import { LIMITS } from '@/lib/residentServices/workflow'

export async function generateMetadata({ params }: PageProps<'/[locale]/resident/complaints'>) {
  const { locale } = await params
  return isLocale(locale) ? accountMetadata((await complaintsTexts(locale)).complaints?.heading) : {}
}

/**
 * Complaints (Phase 2, Stage 2.4): report a problem, and follow your own complaints. The category
 * routes it to its department and starts its deadlines on the server; residents never see the
 * internal handling (assignment, priority, deadlines, notes). Signed-in active residents only.
 */
export default async function ComplaintsPage({ params }: PageProps<'/[locale]/resident/complaints'>) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const resident = await getSignedInResident()
  if (!resident) redirect(accountHref(locale, 'login'))
  const [t, s, k, unread, categories, mine] = await Promise.all([
    accountTexts(locale),
    servicesTexts(locale),
    complaintsTexts(locale),
    residentUnreadCount(resident),
    categoriesFor('complaint', locale),
    ownSubmissions(resident, { kind: 'complaint', limit: 10 }),
  ])
  const c = s.common ?? {}
  const p = k.complaints ?? {}
  const here = `/${locale}/resident/complaints`

  return (
    <ResidentShell locale={locale} resident={resident} t={t} active="complaints" unread={unread} title={p.heading ?? ''}>
      <div className="flex flex-col gap-5">
        {p.intro && <p className="text-ink">{p.intro}</p>}
        <AccountPanel heading={p.formHeading} id="send">
          {categories.length ? (
            <AccountForm
              action={sendComplaint}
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
              messages={servicesMessages(t, s, k)}
              successText={c.sent ?? ''}
              successExtra={
                <Link href={here} className="text-sm font-semibold text-primary underline-offset-4 hover:underline">
                  {c.sendAnother}
                </Link>
              }
            />
          ) : (
            <p className="text-sm text-ink-muted">{p.noCategories}</p>
          )}
        </AccountPanel>
        <AccountPanel heading={p.listHeading} id="mine">
          <SubmissionList items={mine.docs as never} s={s} locale={locale} />
        </AccountPanel>
      </div>
    </ResidentShell>
  )
}
