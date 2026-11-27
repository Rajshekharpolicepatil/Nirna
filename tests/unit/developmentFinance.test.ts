import { describe, expect, it } from 'vitest'

import {
  APPROVAL_MOVES,
  APPROVAL_STATUSES,
  type ApprovalStatus,
  type LedgerEntry,
  mayMoveApproval,
  normaliseVoucher,
  summarise,
  transactionReference,
  wouldOverspend,
} from '@/lib/development/finance'

/** Phase 3, Stage 3.3 — the pure rules of the Panchayat ledger. */
describe('approval steps (D3, D4)', () => {
  const ALL = APPROVAL_STATUSES.map((s) => s.value)
  // Written out again from the plan: staff prepare and submit; only the Super Admin decides.
  const STAFF: Record<ApprovalStatus, ApprovalStatus[]> = { draft: ['submitted'], submitted: ['draft'], rejected: ['draft', 'submitted'], approved: [] }
  const SUPER: Record<ApprovalStatus, ApprovalStatus[]> = { draft: ['submitted'], submitted: ['draft', 'approved', 'rejected'], rejected: ['draft', 'submitted'], approved: [] }

  it('staff can never approve or reject; the Super Admin can; approved is final for everyone', () => {
    for (const from of ALL)
      for (const to of ALL) {
        expect(mayMoveApproval(from, to, false), `staff ${from} → ${to}`).toBe(from === to || STAFF[from].includes(to))
        expect(mayMoveApproval(from, to, true), `super ${from} → ${to}`).toBe(from === to || SUPER[from].includes(to))
      }
    expect(APPROVAL_MOVES.approved).toEqual({})
  })
})

describe('references and vouchers', () => {
  it('FT-<year>-<six digits>', () => {
    expect(transactionReference(42, '2026-11-27T10:00:00.000Z')).toBe('FT-2026-000042')
  })
  it('vouchers compare without case or spacing', () => {
    expect(normaliseVoucher(' bv / 12 a ')).toBe('BV/12A')
    expect(normaliseVoucher('BV/12A')).toBe(normaliseVoucher('bv/12a'))
    expect(normaliseVoucher(null)).toBe('')
  })
})

describe('totals', () => {
  const e = (type: LedgerEntry['type'], amountPaise: number, extra: Partial<LedgerEntry> = {}): LedgerEntry => ({ type, amountPaise, fundingSource: 1, financialYear: 10, ...extra })

  it('adds up allocations, receipts, verified receipts and spending per source and year, and per project', () => {
    const { bySourceYear, byProject, overall } = summarise([
      e('allocation', 1_000_000),
      e('receipt', 600_000, { documented: true }),
      e('receipt', 200_000),
      e('expenditure', 150_000, { project: 7 }),
      e('expenditure', 50_000, { project: 8 }),
      e('receipt', 90_000, { fundingSource: 2 }),
    ])
    expect(bySourceYear).toHaveLength(2)
    const one = bySourceYear.find((r) => r.fundingSource === 1)!
    expect(one).toMatchObject({ allocated: 1_000_000, received: 800_000, verifiedReceived: 600_000, spent: 200_000, balance: 600_000 })
    expect(overall).toMatchObject({ allocated: 1_000_000, received: 890_000, spent: 200_000, balance: 690_000 })
    expect(byProject.get(7)).toBe(150_000)
    expect(byProject.get(8)).toBe(50_000)
  })

  it('a reversal subtracts from the kind of entry it reverses (and from the project)', () => {
    const { overall, byProject } = summarise([
      e('receipt', 500_000, { documented: true }),
      e('expenditure', 200_000, { project: 7 }),
      e('reversal', 200_000, { reversedType: 'expenditure', project: 7 }),
      e('allocation', 300_000),
      e('reversal', 300_000, { reversedType: 'allocation' }),
    ])
    expect(overall).toMatchObject({ allocated: 0, received: 500_000, spent: 0, balance: 500_000 })
    expect(byProject.get(7)).toBe(0)
  })

  it('"received with documents" is never more than "received" after a receipt is reversed', () => {
    const { overall } = summarise([e('receipt', 500_000, { documented: true }), e('reversal', 500_000, { reversedType: 'receipt' })])
    expect(overall.received).toBe(0)
    expect(overall.verifiedReceived).toBe(0)
  })

  it('a reversal without a known original kind is ignored rather than guessed', () => {
    expect(summarise([e('reversal', 100, { reversedType: null })]).overall).toMatchObject({ allocated: 0, received: 0, spent: 0 })
  })
})

describe('overspending (D5)', () => {
  const r = (type: LedgerEntry['type'], amountPaise: number, reversedType?: LedgerEntry['reversedType']): LedgerEntry => ({ type, amountPaise, reversedType, fundingSource: 1, financialYear: 10 })

  it('spending up to the approved receipts is allowed; one paisa more is not', () => {
    const approved = [r('allocation', 9_000_000), r('receipt', 100_000), r('expenditure', 40_000)]
    expect(wouldOverspend(approved, 60_000)).toEqual({ available: 60_000, overspends: false })
    expect(wouldOverspend(approved, 60_001)).toEqual({ available: 60_000, overspends: true })
  })
  it('an allocation alone is not money received', () => {
    expect(wouldOverspend([r('allocation', 1_000_000)], 1).overspends).toBe(true)
  })
  it('reversed receipts and reversed spending change what is available', () => {
    expect(wouldOverspend([r('receipt', 100_000), r('reversal', 100_000, 'receipt')], 1).overspends).toBe(true)
    expect(wouldOverspend([r('receipt', 100_000), r('expenditure', 100_000), r('reversal', 100_000, 'expenditure')], 100_000).overspends).toBe(false)
  })
})
