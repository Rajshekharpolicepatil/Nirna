import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { formatDate } from '@/blocks/shared'
import { CmsPageView, cmsPageMetadata } from '@/components/layout/CmsPageView'
import { meetingTexts } from '@/components/development/meetings'
import { dashboardTexts, financeTotals, projectCounts, recentAnnouncements, recentDecisions, recentUpdates } from '@/components/development/dashboard'
import { formatRupees } from '@/components/development/data'
import { Container } from '@/components/shared/Container'
import { PageBanner } from '@/components/shared/PageBanner'
import { fill } from '@/email/layout'
import { isLocale, locales } from '@/i18n/config'
import { getDictionary } from '@/i18n/getDictionary'
import { announcementPath, announcementsPath } from '@/lib/development/announcements'
import { formatMeetingTime, meetingPath, meetingsPath } from '@/lib/development/meetings'
import { projectPath, projectsPath } from '@/lib/development/paths'
import { routeMeta } from '@/seo/metadata'
import { getPageBySlug } from '@/utilities/queries'

/**
 * The public development dashboard (Phase 3, Stage 3.6) at /development: project counts, approved
 * finances, recent project updates, the latest Gram Sabha decisions and current announcements.
 * Only published / approved records are counted (see components/development/dashboard), and every
 * figure links to the public list behind it.
 *
 * Cached: rebuilt whenever a project, financial entry, meeting or announcement changes (each of
 * those saves refreshes the site), and at most every 5 minutes as a backstop for announcements
 * that start or expire on their own. The CMS page "development" still provides the header when it
 * is published, so editors keep control of it.
 */
export const revalidate = 300
const SLUG = 'development'

export const generateStaticParams = () => locales.map((locale) => ({ locale }))

export async function generateMetadata({ params }: PageProps<'/[locale]/development'>): Promise<Metadata> {
  const { locale } = await params
  if (!isLocale(locale)) return {}
  if (await getPageBySlug(SLUG, locale)) return cmsPageMetadata(SLUG, locale)
  const d = (await dashboardTexts(locale)).dashboard
  return routeMeta({ locale, pathFor: (l) => `/${l}/development`, title: d?.heading, description: d?.intro })
}

const tile = 'flex flex-col gap-1 rounded-2xl border border-border bg-surface p-4 shadow-(--shadow-card) transition-colors hover:border-primary/50'

export default async function DevelopmentPage({ params }: PageProps<'/[locale]/development'>) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const [cms, texts, counts, money, updates, decisions, announcements, mt] = await Promise.all([
    getPageBySlug(SLUG, locale),
    dashboardTexts(locale),
    projectCounts(),
    financeTotals(),
    recentUpdates(locale),
    recentDecisions(locale),
    recentAnnouncements(locale),
    meetingTexts(locale),
  ])
  const d = texts.dashboard ?? {}
  const decisionWords = (mt.decisions ?? {}) as Record<string, string | null | undefined>
  const n = (v: number) => v.toLocaleString(locale === 'kn' ? 'kn-IN' : 'en-IN')
  const rupees = (paise: number) => formatRupees(paise, locale) ?? ''
  const projects = projectsPath(locale)
  const finance = `/${locale}/development/finance`

  const statusTiles: [string | null | undefined, number, string][] = [
    [d.totalProjects, counts.total, projects],
    [d.proposed, counts.byStatus.proposed, `${projects}?status=proposed`],
    [d.approved, counts.byStatus.approved, `${projects}?status=approved`],
    [d.inProgress, counts.byStatus.in_progress, `${projects}?status=in_progress`],
    [d.completed, counts.byStatus.completed, `${projects}?status=completed`],
  ]
  const smaller: [string | null | undefined, number, string][] = (
    [
      [d.onHold, counts.byStatus.on_hold, `${projects}?status=on_hold`],
      [d.cancelled, counts.byStatus.cancelled, `${projects}?status=cancelled`],
    ] as [string | null | undefined, number, string][]
  ).filter(([, count]) => count > 0)
  // Any approved entry at all (allocations count too, even when nothing is received or spent yet).
  const hasFinance = money.allocated !== 0 || money.received !== 0 || money.spent !== 0
  const moneyTiles: [string | null | undefined, number][] = [
    [d.verifiedReceived, money.verifiedReceived],
    [d.spent, money.spent],
    [d.balance, money.balance],
  ]

  return (
    <>
      {cms ? <CmsPageView slug={SLUG} locale={locale} /> : <PageBanner title={d.heading ?? ''} subtitle={d.intro} locale={locale} t={getDictionary(locale)} crumbs={[{ label: d.heading ?? '' }]} />}
      <Container className="flex flex-col gap-10 py-8 sm:py-10">
        <section aria-labelledby="dash-projects">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="dash-projects" className="font-heading text-2xl font-bold text-primary">
              {d.projectsHeading}
            </h2>
            <Link href={projects} className="text-sm font-semibold text-primary hover:underline">
              {d.viewProjects} →
            </Link>
          </div>
          {/* Nothing published yet: say so, rather than a row of zeros that could read as "no work". */}
          {counts.total === 0 && d.noProjectsYet ? (
            <p className="mt-4 rounded-2xl border border-dashed border-border bg-surface px-5 py-6 text-sm text-ink-muted">{d.noProjectsYet}</p>
          ) : (
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {statusTiles.map(([label, count, href]) => (
              <li key={href}>
                <Link href={href} className={tile}>
                  <span className="text-3xl font-bold text-ink tabular-nums">{n(count)}</span>
                  <span className="text-sm text-ink-muted">{label}</span>
                </Link>
              </li>
            ))}
          </ul>
          )}
          {smaller.length > 0 && (
            <p className="mt-3 flex flex-wrap gap-4 text-sm text-ink-muted">
              {smaller.map(([label, count, href]) => (
                <Link key={href} href={href} className="hover:text-primary hover:underline">
                  {label}: <span className="font-semibold text-ink">{n(count)}</span>
                </Link>
              ))}
            </p>
          )}
        </section>

        <section aria-labelledby="dash-finance">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="dash-finance" className="font-heading text-2xl font-bold text-primary">
              {d.financeHeading}
            </h2>
            <Link href={finance} className="text-sm font-semibold text-primary hover:underline">
              {d.viewFinance} →
            </Link>
          </div>
          {/* No approved entries yet: ₹0 here would wrongly suggest the village has no funds. */}
          {!hasFinance && d.noFinanceYet ? (
            <p className="mt-4 rounded-2xl border border-dashed border-border bg-surface px-5 py-6 text-sm text-ink-muted">{d.noFinanceYet}</p>
          ) : (
          <>
          <ul className="mt-4 grid gap-3 sm:grid-cols-3">
            {moneyTiles.map(([label, paise]) => (
              <li key={label ?? ''}>
                <Link href={finance} className={tile}>
                  <span className="text-2xl font-bold text-ink tabular-nums">{rupees(paise)}</span>
                  <span className="text-sm text-ink-muted">{label}</span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-ink-muted">{fill(d.receivedNote ?? '', { received: rupees(money.received), verified: rupees(money.verifiedReceived) })}</p>
          </>
          )}
        </section>

        <div className="grid gap-8 lg:grid-cols-3">
          <section aria-labelledby="dash-updates">
            <h2 id="dash-updates" className="font-heading text-xl font-bold text-primary">
              {d.updatesHeading}
            </h2>
            {updates.length === 0 ? (
              <p className="mt-3 text-sm text-ink-muted">{d.noUpdates}</p>
            ) : (
              <ul className="mt-3 flex flex-col gap-3">
                {updates.map((u) => (
                  <li key={u.id} className="text-sm">
                    <Link href={projectPath(locale, u.project.reference)} className="font-semibold text-primary hover:underline">
                      {u.project.title}
                    </Link>
                    <p className="text-ink">{u.title}</p>
                    <p className="text-xs text-ink-muted">
                      {u.date && formatDate(u.date, locale)}
                      {u.progressPercent != null && <span className="ms-2">· {u.progressPercent}%</span>}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="dash-decisions">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="dash-decisions" className="font-heading text-xl font-bold text-primary">
                {d.decisionsHeading}
              </h2>
              <Link href={meetingsPath(locale)} className="text-sm font-semibold text-primary hover:underline">
                {d.viewMeetings} →
              </Link>
            </div>
            {decisions.length === 0 ? (
              <p className="mt-3 text-sm text-ink-muted">{d.noDecisions}</p>
            ) : (
              <ul className="mt-3 flex flex-col gap-3">
                {decisions.map((r) => (
                  <li key={r.id} className="text-sm">
                    <p className="font-semibold text-ink">
                      {r.title} <span className="text-xs font-normal text-ink-muted">({decisionWords[r.decision] || r.decision})</span>
                    </p>
                    <Link href={meetingPath(locale, r.meeting.slug)} className="text-xs text-primary hover:underline">
                      {r.meeting.title} · {formatMeetingTime(r.meeting.startsAt, locale)}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="dash-announcements">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="dash-announcements" className="font-heading text-xl font-bold text-primary">
                {d.announcementsHeading}
              </h2>
              <Link href={announcementsPath(locale)} className="text-sm font-semibold text-primary hover:underline">
                {d.viewAnnouncements} →
              </Link>
            </div>
            {announcements.length === 0 ? (
              <p className="mt-3 text-sm text-ink-muted">{d.noAnnouncements}</p>
            ) : (
              <ul className="mt-3 flex flex-col gap-3">
                {announcements.map((a) => (
                  <li key={a.id} className="text-sm">
                    <Link href={announcementPath(locale, a.slug)} className="font-semibold text-primary hover:underline">
                      {a.title}
                    </Link>
                    {a.liveFrom && <p className="text-xs text-ink-muted">{formatDate(a.liveFrom, locale)}</p>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {d.figuresNote && <p className="rounded-xl bg-surface-muted p-4 text-sm text-ink-muted">{d.figuresNote}</p>}
      </Container>
    </>
  )
}
