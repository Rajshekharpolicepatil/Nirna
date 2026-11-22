import { describe, expect, it } from 'vitest'

import {
  canMove,
  deadlinesFrom,
  isOverdue,
  reopenPeriodOver,
  type SubmissionKind,
  SUBMISSION_STATUSES,
  type SubmissionStatus,
  referenceFor,
  staffActionFor,
  statusesFor,
} from '@/lib/residentServices/workflow'

/**
 * Phase 2, Stage 2.1: the status rules, checked against the approved plan written out again here
 * independently (so a slip in the table is caught, not copied).
 */
type Move = `${SubmissionStatus}>${SubmissionStatus}:${'staff' | 'resident'}`

const APPROVED: Record<SubmissionKind, Move[]> = {
  complaint: [
    'submitted>under_review:staff',
    'submitted>rejected:staff',
    'submitted>withdrawn:resident',
    'under_review>assigned:staff',
    'under_review>in_progress:staff',
    'under_review>needs_information:staff',
    'under_review>rejected:staff',
    'under_review>withdrawn:resident',
    'needs_information>under_review:staff',
    'needs_information>under_review:resident',
    'needs_information>withdrawn:resident',
    'assigned>in_progress:staff',
    'assigned>needs_information:staff',
    'assigned>withdrawn:resident',
    'in_progress>needs_information:staff',
    'in_progress>resolved:staff',
    'in_progress>withdrawn:resident',
    'resolved>closed:staff',
    'resolved>under_review:resident',
  ],
  panchayat_feedback: [
    'submitted>under_review:staff',
    'submitted>rejected:staff',
    'submitted>withdrawn:resident',
    'under_review>needs_information:staff',
    'under_review>resolved:staff',
    'under_review>rejected:staff',
    'under_review>withdrawn:resident',
    'needs_information>under_review:staff',
    'needs_information>under_review:resident',
    'needs_information>withdrawn:resident',
    'resolved>closed:staff',
  ],
  project_suggestion: [
    'submitted>under_review:staff',
    'submitted>rejected:staff',
    'submitted>withdrawn:resident',
    'under_review>needs_information:staff',
    'under_review>in_progress:staff',
    'under_review>resolved:staff',
    'under_review>rejected:staff',
    'under_review>withdrawn:resident',
    'needs_information>under_review:staff',
    'needs_information>under_review:resident',
    'needs_information>withdrawn:resident',
    'in_progress>needs_information:staff',
    'in_progress>resolved:staff',
    'in_progress>withdrawn:resident',
    'resolved>closed:staff',
  ],
}

const ALL = SUBMISSION_STATUSES.map((s) => s.value)

describe('status transitions', () => {
  for (const kind of Object.keys(APPROVED) as SubmissionKind[]) {
    it(`${kind}: exactly the approved moves are allowed, for exactly the approved person`, () => {
      const allowed = new Set(APPROVED[kind])
      for (const from of ALL) {
        for (const to of ALL) {
          for (const actor of ['staff', 'resident'] as const) {
            expect(canMove(kind, from, to, actor), `${from} → ${to} by ${actor}`).toBe(allowed.has(`${from}>${to}:${actor}`))
          }
        }
      }
    })
  }

  it('closed, rejected and withdrawn are final for every kind', () => {
    for (const kind of Object.keys(APPROVED) as SubmissionKind[]) {
      for (const from of ['closed', 'rejected', 'withdrawn'] as const) {
        for (const to of ALL) {
          expect(canMove(kind, from, to, 'staff') || canMove(kind, from, to, 'resident'), `${kind} ${from} → ${to}`).toBe(false)
        }
      }
    }
  })

  it('feedback never uses Assigned or In progress; project suggestions never use Assigned', () => {
    expect(statusesFor('panchayat_feedback')).not.toContain('assigned')
    expect(statusesFor('panchayat_feedback')).not.toContain('in_progress')
    expect(statusesFor('project_suggestion')).not.toContain('assigned')
    expect(statusesFor('complaint')).toEqual(ALL)
  })

  it('outcomes need Publish, working steps need Edit (D4)', () => {
    for (const s of ['resolved', 'closed', 'rejected'] as const) expect(staffActionFor(s)).toBe('publish')
    for (const s of ['under_review', 'assigned', 'in_progress', 'needs_information'] as const) expect(staffActionFor(s)).toBe('edit')
  })
})

describe('reference numbers (D6)', () => {
  it('prefix, year of creation and a six-digit record number', () => {
    expect(referenceFor('complaint', 123, '2026-11-21T10:00:00Z')).toBe('CP-2026-000123')
    expect(referenceFor('panchayat_feedback', 7, '2027-01-01T00:00:00Z')).toBe('FB-2027-000007')
    expect(referenceFor('project_suggestion', 1234567, '2026-05-05T00:00:00Z')).toBe('PS-2026-1234567')
  })
})

describe('complaint deadlines (D7)', () => {
  const from = new Date('2026-11-01T10:00:00.000Z')
  it('counts whole days from the moment it was sent; empty settings mean no deadline', () => {
    expect(deadlinesFrom(from, { respondWithinDays: 2, resolveWithinDays: 15 })).toEqual({
      responseDueAt: '2026-11-03T10:00:00.000Z',
      resolutionDueAt: '2026-11-16T10:00:00.000Z',
    })
    expect(deadlinesFrom(from, { respondWithinDays: null, resolveWithinDays: 7 })).toEqual({ responseDueAt: null, resolutionDueAt: '2026-11-08T10:00:00.000Z' })
    expect(deadlinesFrom(from, null)).toEqual({ responseDueAt: null, resolutionDueAt: null })
    expect(deadlinesFrom(from, { respondWithinDays: 0, resolveWithinDays: -3 })).toEqual({ responseDueAt: null, resolutionDueAt: null })
  })
})

describe('overdue (D8)', () => {
  const now = new Date('2026-11-20T00:00:00.000Z')
  const past = '2026-11-19T00:00:00.000Z'
  const future = '2026-11-21T00:00:00.000Z'
  it('response deadline passed with no reply, or resolution deadline passed, while it is the Panchayat\'s turn', () => {
    for (const status of ['submitted', 'under_review', 'assigned', 'in_progress']) {
      expect(isOverdue({ status, responseDueAt: past }, now), `${status} no reply`).toBe(true)
      expect(isOverdue({ status, responseDueAt: past, lastResponseAt: past }, now), `${status} replied`).toBe(false)
      expect(isOverdue({ status, resolutionDueAt: past, lastResponseAt: past }, now), `${status} unresolved`).toBe(true)
      expect(isOverdue({ status, responseDueAt: future, resolutionDueAt: future }, now), `${status} in time`).toBe(false)
      expect(isOverdue({ status }, now), `${status} no deadlines`).toBe(false)
    }
  })
  it('never while waiting for the resident, once resolved, or when final', () => {
    for (const status of ['needs_information', 'resolved', 'closed', 'rejected', 'withdrawn']) {
      expect(isOverdue({ status, responseDueAt: past, resolutionDueAt: past }, now), status).toBe(false)
    }
  })
})

describe('reopen period', () => {
  const now = new Date('2026-11-20T00:00:00.000Z')
  it('is over only after the set number of days since it was resolved', () => {
    expect(reopenPeriodOver('2026-11-10T00:00:00.000Z', 30, now)).toBe(false)
    expect(reopenPeriodOver('2026-10-20T23:59:00.000Z', 30, now)).toBe(true)
    expect(reopenPeriodOver(null, 30, now)).toBe(false)
  })
})
