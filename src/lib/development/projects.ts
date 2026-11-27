/**
 * Development projects (Phase 3, Stage 3.2): statuses, the moves allowed between them, categories
 * and reference numbers. Labels here are only for the admin's select fields; the website's wording
 * comes from the CMS (Development Texts).
 */
export const PROJECT_STATUSES = [
  { value: 'proposed', label: 'Proposed' },
  { value: 'approved', label: 'Approved' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'on_hold', label: 'On hold' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
] as const
export type ProjectStatus = (typeof PROJECT_STATUSES)[number]['value']

/** Allowed next statuses. Completed and Cancelled are final. */
export const PROJECT_TRANSITIONS: Record<ProjectStatus, readonly ProjectStatus[]> = {
  proposed: ['approved', 'cancelled'],
  approved: ['in_progress', 'on_hold', 'cancelled'],
  in_progress: ['on_hold', 'completed', 'cancelled'],
  on_hold: ['in_progress', 'cancelled'],
  completed: [],
  cancelled: [],
}

export const canMoveProject = (from: ProjectStatus, to: ProjectStatus) => from === to || PROJECT_TRANSITIONS[from].includes(to)

/** Still being worked on (for "ongoing" figures later). */
export const ONGOING_STATUSES: readonly ProjectStatus[] = ['approved', 'in_progress', 'on_hold']

export const PROJECT_CATEGORIES = [
  { value: 'roads', label: 'Roads and footpaths' },
  { value: 'water', label: 'Drinking water' },
  { value: 'sanitation', label: 'Drainage and sanitation' },
  { value: 'electricity', label: 'Electricity and street lights' },
  { value: 'buildings', label: 'Public buildings (school, anganwadi, hall)' },
  { value: 'health', label: 'Health' },
  { value: 'agriculture', label: 'Agriculture and irrigation' },
  { value: 'environment', label: 'Environment and plantation' },
  { value: 'housing', label: 'Housing' },
  { value: 'other', label: 'Other' },
] as const
export type ProjectCategory = (typeof PROJECT_CATEGORIES)[number]['value']

/** DP-<year of creation>-<record number, six digits>, e.g. DP-2026-000012. */
export const projectReference = (id: number, createdAt: string | Date) =>
  `DP-${new Date(createdAt).getUTCFullYear()}-${String(id).padStart(6, '0')}`

export const PROJECT_REFERENCE = /^DP-\d{4}-\d{6,}$/

/** Indian financial year label, April–March: "2026-27". */
export const FINANCIAL_YEAR = /^(\d{4})-(\d{2})$/
export function financialYearDates(label: string): { start: string; end: string } | null {
  const m = FINANCIAL_YEAR.exec(label)
  if (!m) return null
  const startYear = Number(m[1])
  if ((startYear + 1) % 100 !== Number(m[2])) return null
  return { start: `${startYear}-04-01T00:00:00.000Z`, end: `${startYear + 1}-03-31T23:59:59.999Z` }
}

/** Rupees ⇄ whole paise (decision D2: money is stored as whole paise). */
export const toPaise = (rupees: number) => Math.round(rupees * 100)
export const toRupees = (paise: number) => paise / 100
