/**
 * Financial transparency (Phase 3, Stage 3.3): the ledger's kinds of entry, the approval steps and
 * the totals. Pure functions (no database), so the rules are unit-tested directly.
 *
 * Decisions: money in whole paise (D2); approved entries are locked and corrected only by reversal
 * entries (D3); ONLY the Super Admin approves (D4); spending may not exceed the approved receipts of
 * its funding source and year (D5); "verified" received = approved receipts with a document (D6).
 */
export const TRANSACTION_TYPES = [
  { value: 'allocation', label: 'Allocation (sanctioned amount)' },
  { value: 'receipt', label: 'Funds received' },
  { value: 'expenditure', label: 'Expenditure' },
  { value: 'reversal', label: 'Reversal (corrects an approved entry)' },
] as const
export type TransactionType = (typeof TRANSACTION_TYPES)[number]['value']
/** What a reversal can undo. */
export type BaseType = Exclude<TransactionType, 'reversal'>

export const APPROVAL_STATUSES = [
  { value: 'draft', label: 'Draft' },
  { value: 'submitted', label: 'Submitted for approval' },
  { value: 'approved', label: 'Approved (public)' },
  { value: 'rejected', label: 'Rejected' },
] as const
export type ApprovalStatus = (typeof APPROVAL_STATUSES)[number]['value']

/**
 * Who may move an entry from one approval status to another. Staff (Finance → Edit) prepare and
 * submit; only the Super Admin approves or rejects. Approved is final (corrections by reversal).
 */
export const APPROVAL_MOVES: Record<ApprovalStatus, Partial<Record<ApprovalStatus, 'staff' | 'superAdmin'>>> = {
  draft: { submitted: 'staff' },
  submitted: { draft: 'staff', approved: 'superAdmin', rejected: 'superAdmin' },
  rejected: { draft: 'staff', submitted: 'staff' },
  approved: {},
}

export function mayMoveApproval(from: ApprovalStatus, to: ApprovalStatus, superAdmin: boolean): boolean {
  if (from === to) return true
  const who = APPROVAL_MOVES[from][to]
  // The Super Admin may also do every staff step.
  return who === 'staff' || (who === 'superAdmin' && superAdmin)
}

/** FT-<year of creation>-<record number, six digits>. */
export const transactionReference = (id: number, createdAt: string | Date) =>
  `FT-${new Date(createdAt).getUTCFullYear()}-${String(id).padStart(6, '0')}`

/** Voucher / bill numbers compared without case or spacing differences. */
export const normaliseVoucher = (v: string | null | undefined) => (v ?? '').trim().replace(/\s+/g, '').toUpperCase()

/** One approved ledger entry, as the totals need it. */
export type LedgerEntry = {
  type: TransactionType
  /** For a reversal: the kind of entry it undoes. */
  reversedType?: BaseType | null
  amountPaise: number
  fundingSource: number
  financialYear: number
  project?: number | null
  /** Approved receipt with a supporting document (D6). */
  documented?: boolean
}

export type Totals = { allocated: number; received: number; verifiedReceived: number; spent: number; balance: number }
const empty = (): Totals => ({ allocated: 0, received: 0, verifiedReceived: 0, spent: 0, balance: 0 })

function add(t: Totals, type: BaseType, amount: number, documented: boolean) {
  if (type === 'allocation') t.allocated += amount
  else if (type === 'receipt') {
    t.received += amount
    if (documented) t.verifiedReceived += amount
  } else t.spent += amount
  t.balance = t.received - t.spent
}

/**
 * Totals of APPROVED entries: per funding source and year, per project, and overall. A reversal
 * subtracts from the kind of entry it reverses. All amounts in paise.
 */
export function summarise(entries: LedgerEntry[]) {
  const bySourceYear = new Map<string, Totals & { fundingSource: number; financialYear: number }>()
  const byProject = new Map<number, number>()
  const overall = empty()
  for (const e of entries) {
    const base: BaseType | null = e.type === 'reversal' ? (e.reversedType ?? null) : e.type
    if (!base) continue
    const sign = e.type === 'reversal' ? -1 : 1
    const amount = sign * e.amountPaise
    const key = `${e.financialYear}:${e.fundingSource}`
    const row = bySourceYear.get(key) ?? { ...empty(), fundingSource: e.fundingSource, financialYear: e.financialYear }
    add(row, base, amount, Boolean(e.documented))
    bySourceYear.set(key, row)
    add(overall, base, amount, Boolean(e.documented))
    if (base === 'expenditure' && e.project) byProject.set(e.project, (byProject.get(e.project) ?? 0) + amount)
  }
  // A reversed receipt lowers "received"; "received with documents" can never be more than that.
  for (const t of [...bySourceYear.values(), overall]) t.verifiedReceived = Math.min(t.verifiedReceived, t.received)
  return { bySourceYear: [...bySourceYear.values()], byProject, overall }
}

/**
 * Decision D5: would approving this spending take its funding source below zero for that year?
 * `approved` are the already-approved entries of that source and year (this one excluded).
 */
export function wouldOverspend(approved: LedgerEntry[], amountPaise: number) {
  const { overall } = summarise(approved)
  return { available: overall.received - overall.spent, overspends: overall.spent + amountPaise > overall.received }
}
