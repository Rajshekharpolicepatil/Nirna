import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'

import { provideInformation, rateResolution, reopenComplaint, withdrawSubmission } from '@/actions/residentServices'
import { accountHref } from '@/auth/paths'
import { getSignedInResident } from '@/auth/residentSession'
import { AccountForm } from '@/components/account/AccountForm'
import { accountMetadata, accountTexts, residentUnreadCount } from '@/components/account/accountTexts'
import { AccountPanel, formatDate, ResidentShell } from '@/components/account/ResidentShell'
import {
  complaintsTexts,
  issueTypeOptions,
  kindLabel,
  ownSubmission,
  reopenWindow,
  servicesMessages,
  servicesTexts,
  statusLabel,
} from '@/components/residentServices/data'
import { developmentTexts, linkedProjects } from '@/components/development/data'
import { Icon } from '@/components/shared/Icon'
import { projectPath } from '@/lib/development/paths'
import { fill } from '@/email/layout'
import { isLocale, type Locale } from '@/i18n/config'
import { LIMITS, OPEN_STATUSES, type SubmissionKind, type SubmissionStatus } from '@/lib/residentServices/workflow'

export async function generateMetadata({ params }: PageProps<'/[locale]/resident/submissions/[reference]'>) {
  const { locale, reference } = await params
  return isLocale(locale) ? accountMetadata(decodeURIComponent(reference)) : {}
}

const when = (iso: string, locale: Locale) =>
  formatDate(iso, locale, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })

/** Back to the service's own page (more services join in later stages). */
const backHref = (locale: Locale, kind: SubmissionKind) =>
  kind === 'panchayat_feedback'
    ? `/${locale}/resident/feedback`
    : kind === 'project_suggestion'
      ? `/${locale}/resident/project-suggestions`
      : `/${locale}/resident/complaints`

/**
 * One of the resident's own submissions: what they sent, the Panchayat's replies and the status
 * history (never internal notes or assignments), and — when allowed — the forms to answer a
 * request for information or to withdraw. Another resident's reference simply shows "not found".
 */
export default async function SubmissionPage({ params, searchParams }: PageProps<'/[locale]/resident/submissions/[reference]'>) {
  const { locale, reference: rawReference } = await params
  const done = (await searchParams).done
  if (!isLocale(locale)) notFound()
  const resident = await getSignedInResident()
  if (!resident) redirect(accountHref(locale, 'login'))
  const reference = decodeURIComponent(rawReference)
  const [t, s, k, unread, found] = await Promise.all([
    accountTexts(locale),
    servicesTexts(locale),
    complaintsTexts(locale),
    residentUnreadCount(resident),
    ownSubmission(resident, reference, locale),
  ])
  if (!found) notFound()
  const { submission, history } = found
  const kind = submission.kind as SubmissionKind
  // D10: published projects this suggestion is part of (never the other way round publicly).
  const [projects, dev] = kind === 'project_suggestion' ? await Promise.all([linkedProjects(submission.id, locale), developmentTexts(locale)]) : [[], null]
  const status = submission.status as SubmissionStatus
  const c = s.common ?? {}
  const d = s.detail ?? {}
  const p = s.projects ?? {}
  const messages = servicesMessages(t, s, k)
  const r = k.rating ?? {}
  const ro = k.reopen ?? {}
  const isComplaint = kind === 'complaint'
  const canRate = isComplaint && status === 'resolved' && !submission.rating
  const reopen = isComplaint && status === 'resolved' ? await reopenWindow(submission.id, submission.resolvedAt) : null
  const outcomeLabel = { fully: r.outcomeFully, partially: r.outcomePartially, not: r.outcomeNot }
  const category = typeof submission.category === 'object' && submission.category ? submission.category.name : null
  const reasons: Record<string, string | null | undefined> = {
    duplicate: d.reasonDuplicate,
    abusive: d.reasonAbusive,
    not_panchayat: d.reasonNotPanchayat,
    other: d.reasonOther,
  }

  return (
    <ResidentShell
      locale={locale}
      resident={resident}
      t={t}
      active={kind === 'panchayat_feedback' ? 'feedback' : kind === 'project_suggestion' ? 'projects' : 'complaints'}
      unread={unread}
      title={submission.title}
    >
      <div className="flex flex-col gap-5">
        <Link
          href={backHref(locale, kind)}
          className="inline-flex w-fit items-center gap-1 text-sm font-semibold text-primary underline-offset-4 hover:underline"
        >
          <Icon name="arrowRight" className="size-4 rotate-180" />
          {d.backLink}
        </Link>

        {(done === 'infoSent' || done === 'withdrawn' || done === 'rated' || done === 'reopened') && messages[done] && (
          <p role="status" className="rounded-xl bg-primary-soft px-4 py-3 text-sm text-primary">
            {messages[done]}
          </p>
        )}

        {projects.length > 0 && dev?.projects?.suggestionLinked && (
          <ul className="flex flex-col gap-2">
            {projects.map((pr) => (
              <li key={pr.reference} className="rounded-xl bg-primary-soft px-4 py-3 text-sm text-primary">
                <Link href={projectPath(locale, pr.reference)} className="font-semibold underline-offset-4 hover:underline">
                  {fill(dev.projects!.suggestionLinked!, { project: pr.title })}
                </Link>
              </li>
            ))}
          </ul>
        )}

        <AccountPanel heading={kindLabel(s, kind)} id="submission">
          <dl className="mb-4 grid gap-3 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs font-semibold text-ink-muted">{c.reference}</dt>
              <dd className="font-mono font-semibold text-ink">{submission.reference}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-ink-muted">{c.status}</dt>
              <dd className="font-semibold text-ink">{statusLabel(s, kind, status)}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-ink-muted">{c.submittedOn}</dt>
              <dd className="text-ink">{when(submission.createdAt, locale)}</dd>
            </div>
            {category && (
              <div>
                <dt className="text-xs font-semibold text-ink-muted">{c.categoryLabel}</dt>
                <dd className="text-ink">{category}</dd>
              </div>
            )}
            {kind === 'project_suggestion' && (
              <>
                <div>
                  <dt className="text-xs font-semibold text-ink-muted">{p.projectNameLabel}</dt>
                  <dd className="break-words text-ink">{submission.projectName}</dd>
                </div>
                {submission.projectPlace && (
                  <div>
                    <dt className="text-xs font-semibold text-ink-muted">{p.projectPlaceLabel}</dt>
                    <dd className="break-words text-ink">{submission.projectPlace}</dd>
                  </div>
                )}
                <div>
                  <dt className="text-xs font-semibold text-ink-muted">{p.issueTypeLabel}</dt>
                  <dd className="text-ink">{issueTypeOptions(s).find((o) => o.value === submission.issueType)?.label}</dd>
                </div>
              </>
            )}
          </dl>
          {/* Plain text exactly as typed (React escapes it; line breaks kept). */}
          <p className="break-words whitespace-pre-line text-ink">{submission.description}</p>
          {status === 'rejected' && submission.rejectionReason && (
            <div className="mt-4 rounded-xl bg-surface-muted p-4 text-sm text-ink">
              <p className="font-semibold">{d.rejectedHeading}</p>
              <p>{reasons[submission.rejectionReason]}</p>
              {submission.rejectionNote && <p className="mt-1 whitespace-pre-line">{submission.rejectionNote}</p>}
            </div>
          )}
        </AccountPanel>

        {status === 'needs_information' && (
          <AccountPanel heading={d.provideInfoHeading} id="answer">
            {d.provideInfoIntro && <p className="mb-4 text-sm text-ink">{d.provideInfoIntro}</p>}
            <AccountForm
              action={provideInformation}
              hidden={{ reference: submission.reference ?? '', language: locale }}
              idPrefix="answer"
              fields={[
                {
                  name: 'message',
                  label: d.provideInfoLabel ?? '',
                  type: 'textarea',
                  rows: 5,
                  required: true,
                  maxLength: LIMITS.message.max,
                  rule: 'required',
                },
              ]}
              submit={d.provideInfoButton ?? ''}
              submitting={c.sending ?? ''}
              messages={messages}
            />
          </AccountPanel>
        )}

        {isComplaint && submission.rating && (
          <p className="rounded-xl bg-primary-soft px-4 py-3 text-sm text-ink">
            {fill(r.yours ?? '', { rating: submission.rating })}
            {submission.outcome && <> · {outcomeLabel[submission.outcome as keyof typeof outcomeLabel]}</>}
          </p>
        )}

        {canRate && (
          <AccountPanel heading={r.heading} id="rate">
            {r.intro && <p className="mb-4 text-sm text-ink">{r.intro}</p>}
            <AccountForm
              action={rateResolution}
              hidden={{ reference: submission.reference ?? '', language: locale }}
              idPrefix="rate"
              fields={[
                {
                  name: 'rating',
                  label: r.ratingLabel ?? '',
                  type: 'select',
                  required: true,
                  rule: 'required',
                  options: [
                    { label: r.ratingChoose ?? '', value: '' },
                    { label: r.star5 ?? '5', value: '5' },
                    { label: r.star4 ?? '4', value: '4' },
                    { label: r.star3 ?? '3', value: '3' },
                    { label: r.star2 ?? '2', value: '2' },
                    { label: r.star1 ?? '1', value: '1' },
                  ],
                },
                {
                  name: 'outcome',
                  label: r.outcomeLabel ?? '',
                  type: 'select',
                  required: true,
                  rule: 'required',
                  options: [
                    { label: r.ratingChoose ?? '', value: '' },
                    { label: r.outcomeFully ?? '', value: 'fully' },
                    { label: r.outcomePartially ?? '', value: 'partially' },
                    { label: r.outcomeNot ?? '', value: 'not' },
                  ],
                },
                { name: 'ratingComment', label: r.commentLabel ?? '', type: 'textarea', rows: 3, maxLength: LIMITS.ratingComment.max },
              ]}
              submit={r.button ?? ''}
              submitting={c.sending ?? ''}
              messages={messages}
            />
          </AccountPanel>
        )}

        {reopen && (
          <AccountPanel heading={ro.heading} id="reopen">
            {ro.intro && (
              <p className="mb-4 text-sm text-ink">
                {fill(ro.intro, { date: formatDate(reopen.until, locale, { day: 'numeric', month: 'long', year: 'numeric' }) })}
              </p>
            )}
            <AccountForm
              action={reopenComplaint}
              hidden={{ reference: submission.reference ?? '', language: locale }}
              idPrefix="reopen"
              fields={[
                {
                  name: 'reason',
                  label: ro.reasonLabel ?? '',
                  type: 'textarea',
                  rows: 4,
                  required: true,
                  maxLength: LIMITS.reason.max,
                  rule: 'required',
                },
              ]}
              submit={ro.button ?? ''}
              submitting={c.sending ?? ''}
              messages={messages}
              confirmText={ro.confirm ?? undefined}
            />
          </AccountPanel>
        )}

        <AccountPanel heading={d.historyHeading} id="history">
          <ol className="flex flex-col gap-4">
            {history.map((entry) => {
              const mine = entry.type === 'resident_message'
              const text =
                entry.type === 'status_change' && entry.toStatus
                  ? fill(d.statusChanged ?? '', { status: statusLabel(s, kind, entry.toStatus as SubmissionStatus) })
                  : entry.type === 'reopen'
                    ? d.reopened
                    : entry.type === 'withdrawal'
                      ? d.withdrawnEntry
                      : entry.type === 'rating'
                        ? d.ratedEntry
                        : null
              return (
                <li key={entry.id} className="flex flex-col gap-1 border-s-2 border-primary/25 ps-4">
                  <span className="text-xs text-ink-muted">
                    {when(entry.createdAt, locale)}
                    {(entry.type === 'reply' || mine) && <> · {mine ? d.sentBy : d.panchayat}</>}
                  </span>
                  {text && <span className="text-sm font-semibold text-ink">{text}</span>}
                  {entry.message && <p className="break-words whitespace-pre-line text-ink">{entry.message}</p>}
                </li>
              )
            })}
          </ol>
        </AccountPanel>

        {OPEN_STATUSES.includes(status) && (
          <AccountPanel heading={d.withdrawHeading} id="withdraw">
            {d.withdrawIntro && <p className="mb-4 text-sm text-ink">{d.withdrawIntro}</p>}
            <AccountForm
              action={withdrawSubmission}
              hidden={{ reference: submission.reference ?? '', language: locale }}
              idPrefix="withdraw"
              fields={[
                {
                  name: 'reason',
                  label: d.withdrawReasonLabel ?? '',
                  type: 'textarea',
                  rows: 3,
                  maxLength: LIMITS.reason.max,
                },
              ]}
              submit={d.withdrawButton ?? ''}
              submitting={c.sending ?? ''}
              messages={messages}
              confirmText={d.withdrawConfirm ?? undefined}
            />
          </AccountPanel>
        )}
      </div>
    </ResidentShell>
  )
}
