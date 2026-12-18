import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { formatDate } from '@/blocks/shared'
import { MeetingStatusBadge } from '@/components/development/MeetingStatusBadge'
import { getMeeting, meetingTexts } from '@/components/development/meetings'
import { RichText } from '@/components/RichText'
import { Container } from '@/components/shared/Container'
import { Icon } from '@/components/shared/Icon'
import { PageBanner } from '@/components/shared/PageBanner'
import { ShareBar } from '@/components/shared/ShareBar'
import { shareTexts } from '@/components/shared/shareLabels'
import { fill } from '@/email/layout'
import { textKey } from '@/globals/MeetingTexts'
import { isLocale } from '@/i18n/config'
import { getDictionary } from '@/i18n/getDictionary'
import { projectPath } from '@/lib/development/paths'
import { formatMeetingTime, meetingPath, meetingsPath, quorumMet } from '@/lib/development/meetings'
import { titledLocalesOf } from '@/seo/availability'
import { routeMeta } from '@/seo/metadata'
import { absoluteUrl } from '@/utilities/siteUrl'

type RichValue = Parameters<typeof RichText>[0]['data']

export async function generateMetadata({ params }: PageProps<'/[locale]/gram-sabha/[slug]'>): Promise<Metadata> {
  const { locale, slug } = await params
  if (!isLocale(locale)) return {}
  const found = await getMeeting(slug, locale)
  if (!found) return {}
  const available = await titledLocalesOf('meetings', found.meeting.id)
  return routeMeta({
    locale,
    pathFor: (l) => meetingPath(l, slug),
    title: found.meeting.title,
    availableLocales: available,
    noindex: !available.includes(locale),
  })
}

/**
 * One published meeting (Phase 3, Stage 3.4): when and where, the agenda, attendance as numbers
 * (D8), and — only once approved (D9) — the minutes and resolutions. Papers are downloaded through
 * Payload's access-checked file route.
 */
export default async function MeetingPage({ params }: PageProps<'/[locale]/gram-sabha/[slug]'>) {
  const { locale, slug } = await params
  if (!isLocale(locale)) notFound()
  const [found, texts, share] = await Promise.all([getMeeting(slug, locale), meetingTexts(locale), shareTexts(locale)])
  if (!found) notFound()
  const { meeting: m, documents, resolutions } = found
  const l = texts.list ?? {}
  const d = texts.detail ?? {}
  const types = (texts.types ?? {}) as Record<string, string | null | undefined>
  const statuses = (texts.statuses ?? {}) as Record<string, string | null | undefined>
  const decisions = (texts.decisions ?? {}) as Record<string, string | null | undefined>
  const t = getDictionary(locale)
  const approved = m.minutesStatus === 'approved'
  const quorum = quorumMet(m.attendeesCount, m.quorumRequired)
  const hasAttendance = m.status === 'held' && (m.attendeesCount != null || m.membersPresent != null)

  const facts: [string | null | undefined, string | null | undefined][] = [
    [d.whenLabel, formatMeetingTime(m.startsAt, locale)],
    [d.venueLabel, m.venue],
    [d.typeLabel, types[textKey(m.type)] || m.type],
    ...(m.ward ? ([[d.wardLabel, m.ward]] as [string | null | undefined, string][]) : []),
    ...(m.noticePublishedAt ? ([[d.noticePublishedLabel, formatDate(m.noticePublishedAt, locale)]] as [string | null | undefined, string][]) : []),
  ]

  return (
    <>
      <PageBanner title={m.title} locale={locale} t={t} crumbs={[{ label: l.heading ?? '', href: meetingsPath(locale) }, { label: m.title }]} />
      <Container className="grid gap-8 py-8 sm:py-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-8">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-semibold text-ink-muted">{d.statusLabel}:</span>
            <MeetingStatusBadge status={m.status} label={statuses[m.status] || m.status} />
          </div>
          {(m.status === 'postponed' || m.status === 'cancelled') && m.statusNote && (
            <p className="rounded-xl bg-warning-bg p-4 text-sm text-warning-ink">
              <strong>{d.statusNoteLabel}:</strong> {m.statusNote}
            </p>
          )}

          {m.agenda && (
            <section aria-labelledby="agenda">
              <h2 id="agenda" className="font-heading text-2xl font-bold text-primary">
                {d.agendaHeading}
              </h2>
              <RichText data={m.agenda as RichValue} locale={locale} enableGutter={false} className="mt-3" />
            </section>
          )}

          {m.status === 'held' && (
            <section aria-labelledby="minutes">
              <h2 id="minutes" className="font-heading text-2xl font-bold text-primary">
                {d.minutesHeading}
              </h2>
              {approved && m.minutes ? (
                <RichText data={m.minutes as RichValue} locale={locale} enableGutter={false} className="mt-3" />
              ) : (
                <p className="mt-3 text-sm text-ink-muted">{d.minutesPending}</p>
              )}
            </section>
          )}

          {approved && (
            <section aria-labelledby="resolutions">
              <h2 id="resolutions" className="font-heading text-2xl font-bold text-primary">
                {d.resolutionsHeading}
              </h2>
              {resolutions.length === 0 ? (
                <p className="mt-3 text-sm text-ink-muted">{d.noResolutions}</p>
              ) : (
                <ol className="mt-4 flex flex-col gap-4">
                  {resolutions.map((r) => (
                    <li key={r.id} className="rounded-2xl border border-border bg-surface p-4">
                      <p className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-ink-muted">
                        <span>{r.number}</span>
                        <span>
                          {d.decisionLabel}: <span className="text-ink">{decisions[r.decision] || r.decision}</span>
                        </span>
                      </p>
                      <h3 className="mt-1 font-semibold text-ink">{r.title}</h3>
                      {r.text && <p className="mt-1 whitespace-pre-line text-sm text-ink">{r.text}</p>}
                      {r.projects.length > 0 && (
                        <p className="mt-2 text-sm">
                          <span className="text-ink-muted">{d.relatedProjectsLabel}: </span>
                          {r.projects.map((p, i) => (
                            <span key={p.reference}>
                              {i > 0 && ', '}
                              <Link href={projectPath(locale, p.reference)} className="font-semibold text-primary hover:underline">
                                {p.title}
                              </Link>
                            </span>
                          ))}
                        </p>
                      )}
                    </li>
                  ))}
                </ol>
              )}
            </section>
          )}
        </div>

        <aside className="flex flex-col gap-5">
          <dl className="grid gap-3 rounded-2xl bg-surface p-5 text-sm shadow-(--shadow-card)">
            {facts.map(([label, value]) => (
              <div key={label ?? ''}>
                <dt className="text-xs font-semibold text-ink-muted">{label}</dt>
                <dd className="text-ink">{value}</dd>
              </div>
            ))}
          </dl>

          {hasAttendance && (
            <section aria-labelledby="attendance" className="rounded-2xl bg-surface p-5 text-sm shadow-(--shadow-card)">
              <h2 id="attendance" className="font-heading text-lg font-bold text-primary">
                {d.attendanceHeading}
              </h2>
              <dl className="mt-3 grid gap-3">
                {m.attendeesCount != null && (
                  <div>
                    <dt className="text-xs font-semibold text-ink-muted">{d.attendeesLabel}</dt>
                    <dd className="text-lg font-bold text-ink">{m.attendeesCount.toLocaleString(locale === 'kn' ? 'kn-IN' : 'en-IN')}</dd>
                  </div>
                )}
                {quorum !== null && (
                  <div>
                    <dt className="text-xs font-semibold text-ink-muted">{d.quorumLabel}</dt>
                    <dd className="text-ink">{quorum ? d.quorumMet : d.quorumNotMet}</dd>
                  </div>
                )}
                {m.membersPresent != null && m.membersTotal != null && (
                  <div>
                    <dd className="text-ink">{fill(d.membersLabel ?? '', { present: m.membersPresent, total: m.membersTotal })}</dd>
                  </div>
                )}
              </dl>
            </section>
          )}

          {documents.length > 0 && (
            <section aria-labelledby="documents" className="rounded-2xl bg-surface p-5 shadow-(--shadow-card)">
              <h2 id="documents" className="font-heading text-lg font-bold text-primary">
                {d.documentsHeading}
              </h2>
              <ul className="mt-3 flex flex-col gap-2 text-sm">
                {documents.map((doc) =>
                  doc.url ? (
                    <li key={doc.id}>
                      <a href={doc.url} className="inline-flex items-center gap-2 font-semibold text-primary hover:underline" download>
                        <Icon name="arrowRight" className="size-4 rotate-90" />
                        {doc.title}
                        <span className="sr-only"> — {d.download}</span>
                      </a>
                    </li>
                  ) : null,
                )}
              </ul>
            </section>
          )}

          <ShareBar
            url={absoluteUrl(meetingPath(locale, slug))}
            title={m.title}
            detail={formatMeetingTime(m.startsAt, locale)}
            siteName={share.siteName}
            labels={share.labels}
          />
          <Link href={meetingsPath(locale)} className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
            ← {d.backToList}
          </Link>
        </aside>
      </Container>
    </>
  )
}
