import { describe, expect, it } from 'vitest'

import { projectMapPoints } from '@/blocks/VillageMap/mergeMapPoints'
import { colorFor, groupForCategory, iconPath, MAP_GROUPS, OPTIONAL_GROUPS } from '@/components/map/config'
import {
  canMoveProject,
  financialYearDates,
  PROJECT_STATUSES,
  PROJECT_TRANSITIONS,
  projectReference,
  type ProjectStatus,
  toPaise,
  toRupees,
} from '@/lib/development/projects'

/** Phase 3, Stage 3.2 — the pure rules of development projects. */
describe('project statuses', () => {
  const ALL = PROJECT_STATUSES.map((s) => s.value)
  const APPROVED: Record<ProjectStatus, ProjectStatus[]> = {
    proposed: ['approved', 'cancelled'],
    approved: ['in_progress', 'on_hold', 'cancelled'],
    in_progress: ['on_hold', 'completed', 'cancelled'],
    on_hold: ['in_progress', 'cancelled'],
    completed: [],
    cancelled: [],
  }
  it('exactly the approved moves are allowed (checked against the plan, written out again here)', () => {
    expect(PROJECT_TRANSITIONS).toEqual(APPROVED)
    for (const from of ALL) for (const to of ALL) expect(canMoveProject(from, to), `${from} → ${to}`).toBe(from === to || APPROVED[from].includes(to))
  })
  it('Completed and Cancelled are final', () => {
    for (const to of ALL) {
      if (to !== 'completed') expect(canMoveProject('completed', to)).toBe(false)
      if (to !== 'cancelled') expect(canMoveProject('cancelled', to)).toBe(false)
    }
  })
})

describe('references, financial years and money', () => {
  it('references are DP-<year>-<six-digit record number>', () => {
    expect(projectReference(12, '2026-11-27T10:00:00Z')).toBe('DP-2026-000012')
    expect(projectReference(1234567, '2027-04-01T00:00:00Z')).toBe('DP-2027-1234567')
  })
  it('financial years run April to March and must be consecutive years', () => {
    expect(financialYearDates('2026-27')).toEqual({ start: '2026-04-01T00:00:00.000Z', end: '2027-03-31T23:59:59.999Z' })
    expect(financialYearDates('2099-00')).toEqual({ start: '2099-04-01T00:00:00.000Z', end: '2100-03-31T23:59:59.999Z' })
    for (const bad of ['2026-28', '2026/27', '26-27', '2026-2027', '']) expect(financialYearDates(bad), bad).toBeNull()
  })
  it('rupees ⇄ whole paise without rounding drift', () => {
    expect(toPaise(1250000.5)).toBe(125000050)
    expect(toPaise(0.1 + 0.2)).toBe(30)
    expect(toRupees(125000050)).toBe(1250000.5)
  })
})

describe('development projects on the map (D14)', () => {
  const base = { latitude: 17.7, longitude: 77.3, coordinatesVerified: true, createdAt: '2026-11-27T00:00:00Z', _status: 'published', summary: 'New drain' }
  it('only published projects with verified coordinates, linked to their page, in their own group', () => {
    const points = projectMapPoints(
      [
        { ...base, id: 1, title: 'Drain' },
        { ...base, id: 2, title: 'Draft road', _status: 'draft' },
        { ...base, id: 3, title: 'Unverified', coordinatesVerified: false },
        { ...base, id: 4, title: '' },
      ] as never,
      'kn',
    )
    expect(points).toEqual([
      expect.objectContaining({ id: 'project-1', name: 'Drain', group: 'development', href: '/kn/development/projects/DP-2026-000001' }),
    ])
  })
  it('the group has its own colour and icon, and is shown only when it has markers', () => {
    expect(groupForCategory('development-project')).toBe('development')
    expect(OPTIONAL_GROUPS).toContain('development')
    const others = Object.entries(MAP_GROUPS).filter(([g]) => g !== 'development').map(([, v]) => v.color)
    expect(others).not.toContain(colorFor('development'))
    expect(iconPath('development')).not.toBe(iconPath('other'))
  })
})
