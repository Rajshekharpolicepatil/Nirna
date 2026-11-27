import { neutraliseCell } from '@/auth/accountExport'
import { getPayloadClient } from '@/auth/residentSession'
import { isLocale, type Locale } from '@/i18n/config'
import { transactionReference } from '@/lib/development/finance'
import { projectReference, toRupees } from '@/lib/development/projects'

/**
 * Public CSV of APPROVED financial entries (Phase 3, Stage 3.3): `?lang=kn|en&year=<id>`.
 * Read with public access (approved entries only, no internal fields). Every cell is neutralised
 * so a spreadsheet never runs it as a formula.
 */
export const dynamic = 'force-dynamic'

/** Text cells are neutralised; the amount (a number this code formats itself) is left as a number. */
const cell = (v: unknown, numeric = false) => {
  const s = numeric ? String(v) : String(neutraliseCell(v ?? '') ?? '')
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export async function GET(request: Request) {
  const url = new URL(request.url)
  const langParam = url.searchParams.get('lang') ?? 'kn'
  const locale: Locale = isLocale(langParam) ? langParam : 'kn'
  const yearParam = url.searchParams.get('year')
  const year = yearParam && /^\d{1,9}$/.test(yearParam) ? Number(yearParam) : null
  const payload = await getPayloadClient()
  const [texts, found] = await Promise.all([
    payload.findGlobal({ slug: 'development-texts', locale, fallbackLocale: locale === 'kn' ? 'en' : 'kn', depth: 0 }),
    payload.find({
      collection: 'fund-transactions',
      where: year ? { financialYear: { equals: year } } : {},
      sort: 'date',
      depth: 1,
      pagination: false,
      locale,
      overrideAccess: false,
      user: null,
      populate: { 'funding-sources': { name: true }, 'financial-years': { label: true }, 'development-projects': { title: true, createdAt: true } },
    }),
  ])
  const f = texts.finance ?? {}
  const types: Record<string, string> = {
    allocation: f.typeAllocation ?? 'Allocation',
    receipt: f.typeReceipt ?? 'Funds received',
    expenditure: f.typeExpenditure ?? 'Expenditure',
    reversal: f.typeReversal ?? 'Reversal',
  }
  const AMOUNT = 8
  const header = [
    texts.projects?.referenceLabel ?? 'Reference',
    f.dateCol ?? 'Date',
    f.typeCol ?? 'Type',
    f.sourceCol ?? 'Funding source',
    f.yearLabel ?? 'Financial year',
    f.projectCol ?? 'Project',
    f.voucherCol ?? 'Voucher',
    f.payeeCol ?? 'Paid to',
    `${f.amountCol ?? 'Amount'} (INR)`,
  ]
  const rows = found.docs.map((e) => {
    const project = typeof e.project === 'object' && e.project ? e.project : null
    const sign = e.type === 'reversal' ? -1 : 1
    return [
      transactionReference(e.id, e.createdAt),
      e.date?.slice(0, 10),
      e.type === 'reversal' && e.reversedType ? `${types.reversal} (${types[e.reversedType]})` : types[e.type],
      typeof e.fundingSource === 'object' && e.fundingSource ? e.fundingSource.name : '',
      typeof e.financialYear === 'object' && e.financialYear ? e.financialYear.label : '',
      project ? `${projectReference(project.id, project.createdAt)} ${project.title ?? ''}`.trim() : e.project ? f.unpublishedProject : '',
      e.voucherNumber ?? '',
      e.payee ?? '',
      (sign * toRupees(Number(e.amountPaise ?? 0))).toFixed(2),
    ]
  })
  // A byte-order mark so spreadsheet programs read Kannada correctly.
  const body = '﻿' + [header.map((h) => cell(h)).join(','), ...rows.map((r) => r.map((v, i) => cell(v, i === AMOUNT)).join(','))].join('\r\n') + '\r\n'
  return new Response(body, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="nirna-finance-${year ?? 'all'}-${locale}.csv"`,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
