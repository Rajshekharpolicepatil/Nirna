import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'

import { accountHref } from '@/auth/paths'
import { getSignedInResident } from '@/auth/residentSession'
import { accountMetadata, accountTexts, residentUnreadCount } from '@/components/account/accountTexts'
import { AccountPanel, ResidentShell } from '@/components/account/ResidentShell'
import { HISTORY_FILTERS, type HistoryFilter, historyTexts, kindLabel, ownHistory, servicesTexts } from '@/components/residentServices/data'
import { Pager, pageFrom } from '@/components/residentServices/Pager'
import { SubmissionList } from '@/components/residentServices/SubmissionList'
import { isLocale } from '@/i18n/config'

const PER_PAGE = 10

export async function generateMetadata({ params }: PageProps<'/[locale]/resident/submissions'>) {
  const { locale } = await params
  return isLocale(locale) ? accountMetadata((await historyTexts(locale)).history?.heading) : {}
}

/** One value from the address, or nothing (a repeated ?type=…&type=… counts as nothing). */
const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : undefined)

/**
 * My Submissions (Phase 2, Stage 2.5): everything the resident has sent — complaints, Panchayat
 * feedback and project suggestions — newest first, ten at a time, with a filter by service. The
 * query runs with the resident's own access rights, so only their own records can ever appear.
 * Filters and pages are plain links (they work without JavaScript and can be bookmarked).
 */
export default async function SubmissionsPage({ params, searchParams }: PageProps<'/[locale]/resident/submissions'>) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const resident = await getSignedInResident()
  if (!resident) redirect(accountHref(locale, 'login'))

  const query = await searchParams
  const asked = one(query.type)
  const filter: { value: HistoryFilter } | undefined =
    asked === 'places' ? { value: 'places' } : HISTORY_FILTERS.find((f) => f.value === asked)
  const page = pageFrom(query.page)

  const [t, s, h, unread, found] = await Promise.all([
    accountTexts(locale),
    servicesTexts(locale),
    historyTexts(locale),
    residentUnreadCount(resident),
    ownHistory(resident, { filter: filter?.value, page, limit: PER_PAGE }),
  ])
  const w = h.history ?? {}
  const base = `/${locale}/resident/submissions`
  const href = (type: string | undefined, p = 1) => {
    const q = new URLSearchParams()
    if (type) q.set('type', type)
    if (p > 1) q.set('page', String(p))
    const text = q.toString()
    return text ? `${base}?${text}` : base
  }
  // Past the last page (e.g. an old bookmark): go to the last page that exists.
  if (found.totalPages > 0 && page > found.totalPages) redirect(href(filter?.value, found.totalPages))

  const tabs = [{ value: undefined, label: w.filterAll ?? '' }, ...HISTORY_FILTERS.map((f) => ({ value: f.value as HistoryFilter, label: w[f.text] ?? kindLabel(s, f.kind) })), { value: 'places' as HistoryFilter, label: w.filterPlaces ?? '' }]
  const chip = 'inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-semibold transition-colors'

  return (
    <ResidentShell locale={locale} resident={resident} t={t} active="submissions" unread={unread} title={w.heading ?? ''}>
      <div className="flex flex-col gap-5">
        {w.intro && <p className="text-ink">{w.intro}</p>}
        <AccountPanel>
          <nav aria-label={w.filterLabel ?? undefined} className="mb-5">
            <ul className="flex flex-wrap gap-2">
              {tabs.map((tab) => {
                const current = tab.value === filter?.value
                return (
                  <li key={tab.value ?? 'all'}>
                    <Link
                      href={href(tab.value)}
                      aria-current={current ? 'page' : undefined}
                      className={`${chip} ${current ? 'border-primary bg-primary text-white' : 'border-border text-ink hover:border-primary/50 hover:bg-primary-soft/30'}`}
                    >
                      {tab.label}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </nav>
          {found.docs.length || !filter ? (
            <SubmissionList items={found.docs as never} s={s} locale={locale} showKind h={w} />
          ) : (
            <p className="text-sm text-ink-muted">{w.emptyFiltered}</p>
          )}
          <Pager page={found.page ?? page} totalPages={found.totalPages} href={(p) => href(filter?.value, p)} w={w} />
        </AccountPanel>
      </div>
    </ResidentShell>
  )
}
