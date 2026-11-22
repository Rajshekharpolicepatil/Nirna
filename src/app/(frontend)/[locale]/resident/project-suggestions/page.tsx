import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'

import { sendProjectSuggestion } from '@/actions/residentServices'
import { accountHref } from '@/auth/paths'
import { getSignedInResident } from '@/auth/residentSession'
import { AccountForm } from '@/components/account/AccountForm'
import { accountMetadata, accountTexts, residentUnreadCount } from '@/components/account/accountTexts'
import { AccountPanel, ResidentShell } from '@/components/account/ResidentShell'
import { issueTypeOptions, ownSubmissions, servicesMessages, servicesTexts } from '@/components/residentServices/data'
import { SubmissionList } from '@/components/residentServices/SubmissionList'
import { isLocale } from '@/i18n/config'
import { LIMITS } from '@/lib/residentServices/workflow'

export async function generateMetadata({ params }: PageProps<'/[locale]/resident/project-suggestions'>) {
  const { locale } = await params
  return isLocale(locale) ? accountMetadata((await servicesTexts(locale)).projects?.heading) : {}
}

/**
 * Development project suggestions (Phase 2, Stage 2.3): an idea for a project, or a delay or a
 * quality problem in one. The project is named in words for now (the Development Projects module
 * does not exist yet). Signed-in active residents only; everything is checked on the server.
 */
export default async function ProjectSuggestionsPage({ params }: PageProps<'/[locale]/resident/project-suggestions'>) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const resident = await getSignedInResident()
  if (!resident) redirect(accountHref(locale, 'login'))
  const [t, s, unread, mine] = await Promise.all([
    accountTexts(locale),
    servicesTexts(locale),
    residentUnreadCount(resident),
    ownSubmissions(resident, { kind: 'project_suggestion', limit: 10 }),
  ])
  const c = s.common ?? {}
  const p = s.projects ?? {}
  const here = `/${locale}/resident/project-suggestions`

  return (
    <ResidentShell locale={locale} resident={resident} t={t} active="projects" unread={unread} title={p.heading ?? ''}>
      <div className="flex flex-col gap-5">
        {p.intro && <p className="text-ink">{p.intro}</p>}
        <AccountPanel heading={p.formHeading} id="send">
          <AccountForm
            action={sendProjectSuggestion}
            hidden={{ language: locale }}
            fields={[
              {
                name: 'projectName',
                label: p.projectNameLabel ?? '',
                required: true,
                maxLength: LIMITS.projectName.max,
                help: p.projectNameHelp ?? undefined,
                rule: 'required',
              },
              { name: 'projectPlace', label: p.projectPlaceLabel ?? '', maxLength: LIMITS.projectPlace.max },
              {
                name: 'issueType',
                label: p.issueTypeLabel ?? '',
                type: 'select',
                required: true,
                options: [{ label: c.categoryChoose ?? '', value: '' }, ...issueTypeOptions(s)],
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
        </AccountPanel>
        <AccountPanel heading={p.listHeading} id="mine">
          <SubmissionList items={mine.docs as never} s={s} locale={locale} />
        </AccountPanel>
      </div>
    </ResidentShell>
  )
}
