import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'

import { formatDate } from '@/blocks/shared'
import { developmentTexts, financialYearOptions, formatRupees } from '@/components/development/data'
import { approvedEntries, approvedLedger, financeNames } from '@/components/development/finance'
import { Container } from '@/components/shared/Container'
import { PageBanner } from '@/components/shared/PageBanner'
import { fill } from '@/email/layout'
import { isLocale } from '@/i18n/config'
import { getDictionary } from '@/i18n/getDictionary'
import { projectPath } from '@/lib/development/paths'
import { transactionReference } from '@/lib/development/finance'
import { projectReference } from '@/lib/development/projects'
import { routeMeta } from '@/seo/metadata'

export async function generateMetadata({ params }: PageProps<'/[locale]/development/finance'>): Promise<Metadata> {
  const { locale } = await params
  if (!isLocale(locale)) return {}
  const f = (await developmentTexts(locale)).finance
  // Year and page filters share the page's address (canonical).
  return routeMeta({ locale, pathFor: (l) => `/${l}/development/finance`, title: f?.heading, description: f?.intro })
}

const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : undefined)

/**
 * Panchayat finances (Phase 3, Stage 3.3): totals per funding source and year, spending per project
 * and the list of entries — APPROVED entries only (public access returns nothing else). Every figure
 * is the sum of the entries listed.
 */
export default async function FinancePage({ params, searchParams }: PageProps<'/[locale]/development/finance'>) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const sp = await searchParams
  const years = await financialYearOptions()
  const yearParam = one(sp.year)
  const year = yearParam && years.some((y) => y.value === yearParam) ? Number(yearParam) : null
  const pageNum = Number(one(sp.page) ?? '1')
  const page = Number.isInteger(pageNum) && pageNum >= 1 && pageNum <= 1000 ? pageNum : 1

  const [texts, summary, entries] = await Promise.all([developmentTexts(locale), approvedLedger(year), approvedEntries(locale, year, page)])
  const names = await financeNames(locale, [...new Set(summary.bySourceYear.map((r) => r.fundingSource))], [...summary.byProject.keys()])
  const f = texts.finance ?? {}
  const p = texts.projects ?? {}
  const t = getDictionary(locale)
  const base = `/${locale}/development/finance`
  const href = (pg: number) => {
    const q = new URLSearchParams()
    if (year) q.set('year', String(year))
    if (pg > 1) q.set('page', String(pg))
    const s = q.toString()
    return s ? `${base}?${s}` : base
  }
  if (entries.totalPages > 0 && page > entries.totalPages) redirect(href(entries.totalPages))
  const money = (paise: number | null | undefined) => formatRupees(paise ?? 0, locale)
  const typeLabel: Record<string, string | null | undefined> = { allocation: f.typeAllocation, receipt: f.typeReceipt, expenditure: f.typeExpenditure, reversal: f.typeReversal }

  // Per funding source (summed over the chosen year, or all years).
  const bySource = new Map<number, { allocated: number; received: number; verifiedReceived: number; spent: number; balance: number }>()
  for (const r of summary.bySourceYear) {
    const row = bySource.get(r.fundingSource) ?? { allocated: 0, received: 0, verifiedReceived: 0, spent: 0, balance: 0 }
    for (const k of ['allocated', 'received', 'verifiedReceived', 'spent', 'balance'] as const) row[k] += r[k]
    bySource.set(r.fundingSource, row)
  }
  const th = 'px-3 py-2 text-start text-xs font-semibold text-ink-muted'
  const td = 'px-3 py-2 align-top'
  const num = 'px-3 py-2 text-end tabular-nums whitespace-nowrap'
  const csv = `/api/development-finance?lang=${locale}${year ? `&year=${year}` : ''}`

  return (
    <>
      <PageBanner title={f.heading ?? ''} subtitle={f.intro} locale={locale} t={t} crumbs={[{ label: f.heading ?? '' }]} />
      <Container className="flex flex-col gap-8 py-8 sm:py-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <form method="get" action={base} className="flex flex-wrap items-end gap-2">
            <label className="block text-sm font-semibold text-ink">
              {f.yearLabel}
              <select name="year" defaultValue={year ? String(year) : ''} className="mt-1 h-11 rounded-xl border border-border bg-surface px-3 text-base text-ink">
                <option value="">{f.allYears}</option>
                {years.map((y) => (
                  <option key={y.value} value={y.value}>
                    {y.label}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className="h-11 rounded-full bg-primary px-5 font-semibold text-primary-foreground">
              {f.showButton}
            </button>
          </form>
          <a href={csv} className="inline-flex h-11 items-center rounded-full border border-primary px-5 text-sm font-semibold text-primary hover:bg-primary-soft" download>
            {f.downloadCsv}
          </a>
        </div>
        {f.approvedNote && <p className="text-sm text-ink-muted">{f.approvedNote}</p>}

        <section aria-labelledby="by-source">
          <h2 id="by-source" className="font-heading text-2xl font-bold text-primary">
            {f.bySourceHeading}
          </h2>
          {bySource.size === 0 ? (
            <p className="mt-3 text-sm text-ink-muted">{f.noEntries}</p>
          ) : (
            <div className="mt-3 overflow-x-auto rounded-2xl bg-surface shadow-(--shadow-card)">
              <table className="w-full min-w-[40rem] text-sm">
                <thead className="border-b border-border">
                  <tr>
                    <th scope="col" className={th}>{f.sourceCol}</th>
                    <th scope="col" className={`${th} text-end`}>{f.allocatedCol}</th>
                    <th scope="col" className={`${th} text-end`}>{f.receivedCol}</th>
                    <th scope="col" className={`${th} text-end`}>{f.verifiedCol}</th>
                    <th scope="col" className={`${th} text-end`}>{f.spentCol}</th>
                    <th scope="col" className={`${th} text-end`}>{f.balanceCol}</th>
                  </tr>
                </thead>
                <tbody>
                  {[...bySource.entries()].map(([sourceId, r]) => {
                    const s = names.sources.get(sourceId)
                    return (
                      <tr key={sourceId} className="border-b border-border/60">
                        <th scope="row" className={`${td} text-start font-semibold text-ink`}>
                          {s?.name ?? `#${sourceId}`}
                          {s?.verified && <span className="ms-1 text-xs font-normal text-primary">({p.verifiedSource})</span>}
                        </th>
                        <td className={num}>{money(r.allocated)}</td>
                        <td className={num}>{money(r.received)}</td>
                        <td className={num}>{money(r.verifiedReceived)}</td>
                        <td className={num}>{money(r.spent)}</td>
                        <td className={`${num} font-semibold`}>{money(r.balance)}</td>
                      </tr>
                    )
                  })}
                </tbody>
                <tfoot>
                  <tr className="font-bold text-ink">
                    <th scope="row" className={`${td} text-start`}>{f.totalRow}</th>
                    <td className={num}>{money(summary.overall.allocated)}</td>
                    <td className={num}>{money(summary.overall.received)}</td>
                    <td className={num}>{money(summary.overall.verifiedReceived)}</td>
                    <td className={num}>{money(summary.overall.spent)}</td>
                    <td className={num}>{money(summary.overall.balance)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </section>

        {summary.byProject.size > 0 && (
          <section aria-labelledby="by-project">
            <h2 id="by-project" className="font-heading text-2xl font-bold text-primary">
              {f.byProjectHeading}
            </h2>
            <div className="mt-3 overflow-x-auto rounded-2xl bg-surface shadow-(--shadow-card)">
              <table className="w-full min-w-[32rem] text-sm">
                <thead className="border-b border-border">
                  <tr>
                    <th scope="col" className={th}>{f.projectCol}</th>
                    <th scope="col" className={`${th} text-end`}>{f.budgetCol}</th>
                    <th scope="col" className={`${th} text-end`}>{f.spentCol}</th>
                  </tr>
                </thead>
                <tbody>
                  {[...summary.byProject.entries()].map(([projectId, spent]) => {
                    const pr = names.projects.get(projectId)
                    return (
                      <tr key={projectId} className="border-b border-border/60">
                        <th scope="row" className={`${td} text-start font-semibold`}>
                          {pr ? (
                            <Link href={projectPath(locale, pr.reference)} className="text-primary hover:underline">
                              {pr.title}
                            </Link>
                          ) : (
                            <span className="font-normal text-ink-muted italic">{f.unpublishedProject}</span>
                          )}
                        </th>
                        <td className={num}>{pr?.budgetPaise != null ? money(pr.budgetPaise) : '—'}</td>
                        <td className={`${num} font-semibold`}>{money(spent)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <section aria-labelledby="entries">
          <h2 id="entries" className="font-heading text-2xl font-bold text-primary">
            {f.entriesHeading}
          </h2>
          {entries.docs.length === 0 ? (
            <p className="mt-3 text-sm text-ink-muted">{f.noEntries}</p>
          ) : (
            <div className="mt-3 overflow-x-auto rounded-2xl bg-surface shadow-(--shadow-card)">
              <table className="w-full min-w-[48rem] text-sm">
                <thead className="border-b border-border">
                  <tr>
                    <th scope="col" className={th}>{f.dateCol}</th>
                    <th scope="col" className={th}>{f.typeCol}</th>
                    <th scope="col" className={th}>{f.sourceCol}</th>
                    <th scope="col" className={th}>{f.projectCol}</th>
                    <th scope="col" className={th}>{f.voucherCol}</th>
                    <th scope="col" className={th}>{f.payeeCol}</th>
                    <th scope="col" className={`${th} text-end`}>{f.amountCol}</th>
                    <th scope="col" className={th}>{f.documentsCol}</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.docs.map((e) => {
                    const source = typeof e.fundingSource === 'object' && e.fundingSource ? e.fundingSource.name : ''
                    const project = typeof e.project === 'object' && e.project ? e.project : null
                    const sign = e.type === 'reversal' ? '−' : ''
                    return (
                      <tr key={e.id} className="border-b border-border/60">
                        <td className={`${td} whitespace-nowrap`}>{e.date ? formatDate(e.date, locale) : ''}</td>
                        <td className={td}>
                          {typeLabel[e.type] || e.type}
                          {e.type === 'reversal' && e.reversedType && <span className="block text-xs text-ink-muted">({typeLabel[e.reversedType]})</span>}
                          <span className="block font-mono text-[0.7rem] text-ink-muted">{transactionReference(e.id, e.createdAt)}</span>
                        </td>
                        <td className={td}>{source}</td>
                        <td className={td}>
                          {project?.title ? (
                            <Link href={projectPath(locale, projectReference(project.id, project.createdAt))} className="text-primary hover:underline">
                              {project.title}
                            </Link>
                          ) : e.project ? (
                            <span className="text-ink-muted italic">{f.unpublishedProject}</span>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className={`${td} font-mono text-xs`}>{e.voucherNumber || '—'}</td>
                        <td className={td}>{e.payee || '—'}</td>
                        <td className={`${num} font-semibold`}>
                          {sign}
                          {money(e.amountPaise)}
                        </td>
                        <td className={td}>
                          {(entries.documents.get(e.id) ?? []).map((d) => (
                            <a key={d.url} href={d.url} className="block text-primary hover:underline" download>
                              {d.title}
                            </a>
                          ))}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
          {entries.totalPages > 1 && (
            <nav aria-label={p.pagesLabel ?? undefined} className="mt-5 flex flex-wrap items-center justify-between gap-3">
              {entries.page && entries.page > 1 ? (
                <Link href={href(entries.page - 1)} rel="prev" className="inline-flex min-h-10 items-center rounded-full border border-border px-4 text-sm font-semibold text-primary">
                  ← {p.previous}
                </Link>
              ) : (
                <span />
              )}
              <p className="text-sm text-ink-muted">{fill(p.pageOf ?? '', { page: entries.page ?? 1, pages: entries.totalPages })}</p>
              {entries.hasNextPage && entries.nextPage ? (
                <Link href={href(entries.nextPage)} rel="next" className="inline-flex min-h-10 items-center rounded-full border border-border px-4 text-sm font-semibold text-primary">
                  {p.next} →
                </Link>
              ) : (
                <span />
              )}
            </nav>
          )}
        </section>
      </Container>
    </>
  )
}
