import { describe, expect, it } from 'vitest'

import {
  baseMap,
  DISTRICT_OVERVIEW,
  distanceKm,
  groupForCategory,
  MAP_GROUPS,
} from '@/components/map/config'

describe('village map config', () => {
  it('maps every Map Location category to a filter group', () => {
    expect(groupForCategory('temple')).toBe('temples')
    expect(groupForCategory('school')).toBe('education')
    expect(groupForCategory('college')).toBe('education')
    expect(groupForCategory('hospital')).toBe('healthcare')
    expect(groupForCategory('bank')).toBe('public')
    expect(groupForCategory('bus-stop')).toBe('public')
    expect(groupForCategory('public-facility')).toBe('public')
    expect(groupForCategory('government-office')).toBe('public')
    expect(groupForCategory('other-service')).toBe('public')
    expect(groupForCategory('landmark')).toBe('other')
    expect(groupForCategory('unknown-new-category')).toBe('other')
    // Facility and Place categories (markers now come from Places/Facilities too)
    expect(groupForCategory('government-school')).toBe('education')
    expect(groupForCategory('private-school')).toBe('education')
    expect(groupForCategory('government-hospital')).toBe('healthcare')
    expect(groupForCategory('private-hospital')).toBe('healthcare')
    expect(groupForCategory('clinic')).toBe('healthcare')
    expect(groupForCategory('historical')).toBe('other')
    // Place "public" (public place) sits with public facilities
    expect(groupForCategory('public')).toBe('public')
  })

  it('covers each category exactly once', () => {
    const all = Object.values(MAP_GROUPS).flatMap((g) => g.categories)
    expect(new Set(all).size).toBe(all.length)
  })

  it('uses a free, key-less base map and credits OpenStreetMap', () => {
    expect(baseMap.styleUrl).toMatch(/^https:\/\/tiles\.openfreemap\.org\//)
    expect(baseMap.attribution).toContain('OpenStreetMap')
    expect(baseMap.rasterFallback.attribution).toContain('OpenStreetMap')
    expect(baseMap.styleUrl).not.toMatch(/key=|token=/i)
  })

  it('falls back to a district-level view, not a street-level point', () => {
    expect(DISTRICT_OVERVIEW.zoom).toBeLessThanOrEqual(11)
  })
})

describe('distanceKm', () => {
  it('is zero for the same point and symmetric', () => {
    expect(distanceKm([17.9, 77.5], [17.9, 77.5])).toBe(0)
    const a: [number, number] = [17.9104, 77.5199]
    const b: [number, number] = [17.95, 77.55]
    expect(distanceKm(a, b)).toBeCloseTo(distanceKm(b, a), 10)
  })

  it('matches a known distance (one degree of latitude ≈ 111 km)', () => {
    expect(distanceKm([17, 77], [18, 77])).toBeCloseTo(111.2, 0)
  })
})
