import 'server-only'

import { cache } from 'react'
import type { Where } from 'payload'

import { getPayloadClient } from '@/auth/residentSession'
import type { Locale } from '@/i18n/config'
import { PROJECT_CATEGORIES, PROJECT_REFERENCE, PROJECT_STATUSES, projectReference } from '@/lib/development/projects'
import type { DevelopmentText } from '@/payload-types'

/**
 * Data for the public Development pages (Phase 3, Stage 3.2). Every query runs with PUBLIC access
 * (no account), so only published projects, public updates and public documents of published
 * projects can ever be returned, and never an internal field.
 */
const PUBLIC = { overrideAccess: false, fallbackLocale: false } as const
export const PER_PAGE = 12

export const developmentTexts = cache(async (locale: Locale): Promise<DevelopmentText> => {
  const payload = await getPayloadClient()
  return payload.findGlobal({ slug: 'development-texts', locale, fallbackLocale: locale === 'kn' ? 'en' : 'kn', depth: 0 })
})

export type ProjectFilters = { q?: string; status?: string; category?: string; year?: string; page: number }

const STATUS_VALUES = new Set<string>(PROJECT_STATUSES.map((s) => s.value))
const CATEGORY_VALUES = new Set<string>(PROJECT_CATEGORIES.map((c) => c.value))

/** Only known values are used; anything else in the address is ignored. */
export function cleanFilters(input: Record<string, string | string[] | undefined>): ProjectFilters {
  const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v.trim() : undefined)
  const page = Number(one(input.page) ?? '1')
  const status = one(input.status)
  const category = one(input.category)
  const year = one(input.year)
  return {
    q: one(input.q)?.slice(0, 80) || undefined,
    status: status && STATUS_VALUES.has(status) ? status : undefined,
    category: category && CATEGORY_VALUES.has(category) ? category : undefined,
    year: year && /^\d{1,9}$/.test(year) ? year : undefined,
    page: Number.isInteger(page) && page >= 1 && page <= 1000 ? page : 1,
  }
}

/** Record id from a reference (DP-2026-000012 → 12), or null. */
export const idFromReference = (reference: string) => (PROJECT_REFERENCE.test(reference) ? Number(reference.split('-')[2]) : null)

export async function listProjects(locale: Locale, f: ProjectFilters) {
  const payload = await getPayloadClient()
  const and: Where[] = []
  if (f.status) and.push({ status: { equals: f.status } })
  if (f.category) and.push({ category: { equals: f.category } })
  if (f.year) and.push({ financialYear: { equals: Number(f.year) } })
  if (f.q) {
    const id = idFromReference(f.q.toUpperCase())
    and.push(id ? { id: { equals: id } } : { title: { like: f.q } })
  }
  return payload.find({
    collection: 'development-projects',
    where: and.length ? { and } : {},
    sort: '-createdAt',
    page: f.page,
    limit: PER_PAGE,
    depth: 1,
    locale,
    select: {
      title: true,
      summary: true,
      status: true,
      category: true,
      progressPercent: true,
      approvedBudgetPaise: true,
      estimatedCostPaise: true,
      financialYear: true,
      coverImage: true,
      createdAt: true,
    },
    populate: { 'financial-years': { label: true } },
    ...PUBLIC,
  })
}

export const financialYearOptions = cache(async () => {
  const payload = await getPayloadClient()
  const years = await payload.find({ collection: 'financial-years', sort: '-label', limit: 50, depth: 0, select: { label: true }, ...PUBLIC })
  return years.docs.map((y) => ({ value: String(y.id), label: y.label }))
})

/** One published project by its reference, with its public updates and documents; or null. */
export async function getProject(reference: string, locale: Locale) {
  const id = idFromReference(reference)
  if (!id) return null
  const payload = await getPayloadClient()
  const project = await payload.findByID({ collection: 'development-projects', id, depth: 1, locale, ...PUBLIC, disableErrors: true }).catch(() => null)
  // The reference must match exactly (the year is part of it).
  if (!project || projectReference(project.id, project.createdAt) !== reference) return null
  const [updates, documents] = await Promise.all([
    payload.find({ collection: 'project-updates', where: { project: { equals: id } }, sort: '-date', limit: 50, depth: 1, locale, ...PUBLIC }),
    payload.find({ collection: 'documents', where: { project: { equals: id } }, sort: '-createdAt', limit: 50, depth: 0, locale, ...PUBLIC }),
  ])
  return { project, updates: updates.docs, documents: documents.docs }
}

/** ₹ with Indian digit grouping, e.g. ₹12,50,000 (paise → rupees). */
export function formatRupees(paise: number | null | undefined, locale: Locale) {
  if (paise === null || paise === undefined) return null
  return new Intl.NumberFormat(locale === 'kn' ? 'kn-IN' : 'en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: paise % 100 === 0 ? 0 : 2,
  }).format(paise / 100)
}

/**
 * Published projects that staff linked to one resident suggestion (D10), for that resident's own
 * suggestion page. The link field is staff-only, so this reads with the server's rights and
 * returns nothing but the published project's title and reference.
 */
export async function linkedProjects(submissionId: number, locale: Locale) {
  const payload = await getPayloadClient()
  const found = await payload.find({
    collection: 'development-projects',
    where: { and: [{ linkedSuggestions: { contains: submissionId } }, { _status: { equals: 'published' } }] },
    select: { title: true, createdAt: true },
    depth: 0,
    limit: 10,
    locale,
    fallbackLocale: locale === 'kn' ? 'en' : 'kn',
    overrideAccess: true,
  })
  return found.docs.map((p) => ({ title: p.title, reference: projectReference(p.id, p.createdAt) }))
}
