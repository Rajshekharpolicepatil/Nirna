import 'server-only'

import { cache } from 'react'
import type { Where } from 'payload'

import { getPayloadClient } from '@/auth/residentSession'
import type { Locale } from '@/i18n/config'
import { type BaseType, type LedgerEntry, summarise, type TransactionType } from '@/lib/development/finance'
import { projectReference } from '@/lib/development/projects'

/**
 * Data for the public finance page (Phase 3, Stage 3.3). Read with PUBLIC access, which returns
 * APPROVED entries only (drafts, submitted and rejected entries never), and never internal fields.
 */
const PUBLIC = { overrideAccess: false, user: null, fallbackLocale: false } as const
export const ENTRIES_PER_PAGE = 20
const idOf = (v: unknown) => (typeof v === 'object' && v ? (v as { id: number }).id : (v as number | null | undefined)) ?? null

/** Every approved entry (of one year, or all years), reduced to what the totals need. */
export const approvedLedger = cache(async (yearId: number | null) => {
  const payload = await getPayloadClient()
  const found = await payload.find({
    collection: 'fund-transactions',
    where: yearId ? { financialYear: { equals: yearId } } : {},
    select: { type: true, reversedType: true, amountPaise: true, fundingSource: true, financialYear: true, project: true },
    depth: 0,
    pagination: false,
    ...PUBLIC,
  })
  // D6: a receipt counts as verified when a supporting document is attached (any document; the
  // count only, never the file).
  const receiptIds = found.docs.filter((d) => d.type === 'receipt').map((d) => d.id)
  const documented = new Set<number>()
  if (receiptIds.length) {
    const docs = await payload.find({
      collection: 'documents',
      where: { transaction: { in: receiptIds } },
      select: { transaction: true },
      depth: 0,
      pagination: false,
      overrideAccess: true,
    })
    for (const d of docs.docs) {
      const t = idOf(d.transaction)
      if (t) documented.add(t)
    }
  }
  const entries: LedgerEntry[] = found.docs.map((d) => ({
    type: d.type as TransactionType,
    reversedType: (d.reversedType as BaseType | null) ?? null,
    amountPaise: Number(d.amountPaise ?? 0),
    fundingSource: idOf(d.fundingSource)!,
    financialYear: idOf(d.financialYear)!,
    project: idOf(d.project),
    documented: documented.has(d.id),
  }))
  return summarise(entries)
})

/** Names for the funding sources and published projects in the totals. */
export async function financeNames(locale: Locale, sourceIds: number[], projectIds: number[]) {
  const payload = await getPayloadClient()
  const [sources, projects] = await Promise.all([
    sourceIds.length
      ? payload.find({ collection: 'funding-sources', where: { id: { in: sourceIds } }, select: { name: true, verified: true }, depth: 0, pagination: false, locale, ...PUBLIC, fallbackLocale: locale === 'kn' ? 'en' : 'kn' })
      : null,
    projectIds.length
      ? payload.find({ collection: 'development-projects', where: { id: { in: projectIds } }, select: { title: true, createdAt: true, approvedBudgetPaise: true }, depth: 0, pagination: false, locale, ...PUBLIC })
      : null,
  ])
  return {
    sources: new Map((sources?.docs ?? []).map((s) => [s.id, { name: s.name, verified: Boolean(s.verified) }])),
    // Unpublished projects are not returned by public access: the page then says so.
    projects: new Map(
      (projects?.docs ?? []).map((p) => [p.id, { title: p.title, reference: projectReference(p.id, p.createdAt), budgetPaise: p.approvedBudgetPaise ?? null }]),
    ),
  }
}

/** One page of approved entries, newest first, with their public documents. */
export async function approvedEntries(locale: Locale, yearId: number | null, page: number) {
  const payload = await getPayloadClient()
  const where: Where = yearId ? { financialYear: { equals: yearId } } : {}
  const found = await payload.find({
    collection: 'fund-transactions',
    where,
    sort: '-date',
    page,
    limit: ENTRIES_PER_PAGE,
    depth: 1,
    locale,
    select: { type: true, reversedType: true, amountPaise: true, date: true, voucherNumber: true, payee: true, description: true, fundingSource: true, project: true, createdAt: true },
    populate: { 'funding-sources': { name: true }, 'development-projects': { title: true, createdAt: true } },
    ...PUBLIC,
  })
  const ids = found.docs.map((d) => d.id)
  const docs = ids.length
    ? await payload.find({ collection: 'documents', where: { transaction: { in: ids } }, select: { title: true, url: true, transaction: true }, depth: 0, pagination: false, locale, ...PUBLIC })
    : { docs: [] }
  const byEntry = new Map<number, { title: string; url: string }[]>()
  for (const d of docs.docs) {
    const t = idOf(d.transaction)
    if (t && d.url) byEntry.set(t, [...(byEntry.get(t) ?? []), { title: d.title, url: d.url }])
  }
  return { ...found, documents: byEntry }
}

/** Approved spending on one project (expenditure minus its reversals), in paise. */
export async function projectSpending(projectId: number) {
  const payload = await getPayloadClient()
  const found = await payload.find({
    collection: 'fund-transactions',
    where: { project: { equals: projectId } },
    select: { type: true, reversedType: true, amountPaise: true, fundingSource: true, financialYear: true, project: true },
    depth: 0,
    pagination: false,
    ...PUBLIC,
  })
  if (!found.docs.length) return null
  const entries = found.docs.map((d) => ({
    type: d.type as TransactionType,
    reversedType: (d.reversedType as BaseType | null) ?? null,
    amountPaise: Number(d.amountPaise ?? 0),
    fundingSource: idOf(d.fundingSource)!,
    financialYear: idOf(d.financialYear)!,
    project: projectId,
  }))
  return summarise(entries).byProject.get(projectId) ?? 0
}
