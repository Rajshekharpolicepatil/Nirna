import { describe, expect, it } from 'vitest'

import { mergeMapPoints } from '@/blocks/VillageMap/mergeMapPoints'
import { docPath } from '@/utilities/routes'

const coords = { latitude: 17.68, longitude: 77.31, coordinatesVerified: true }

const place = (id: number, extra: Record<string, unknown> = {}) => ({
  id,
  name: `Place ${id}`,
  slug: `place-${id}`,
  category: 'temple' as const,
  _status: 'published' as const,
  ...coords,
  ...extra,
})

const facility = (id: number, extra: Record<string, unknown> = {}) => ({
  id,
  name: `Facility ${id}`,
  slug: `facility-${id}`,
  category: 'government-school' as const,
  _status: 'published' as const,
  ...coords,
  ...extra,
})

describe('mergeMapPoints', () => {
  it('plots Places and Facilities that have verified coordinates', () => {
    const points = mergeMapPoints([], [place(1)], [facility(1)], 'en')
    expect(points.map((p) => [p.id, p.group])).toEqual([
      ['place-1', 'temples'],
      ['facility-1', 'education'],
    ])
  })

  it('never plots unverified or missing coordinates', () => {
    const points = mergeMapPoints(
      [{ id: 9, name: 'Unverified', category: 'landmark', ...coords, coordinatesVerified: false }],
      [place(1, { coordinatesVerified: false }), place(2, { latitude: null })],
      [facility(3, { coordinatesVerified: null })],
      'en',
    )
    expect(points).toEqual([])
  })

  it('gives unique IDs even when collections share numeric IDs', () => {
    const points = mergeMapPoints(
      [{ id: 1, name: 'Bus stand', category: 'bus-stop', ...coords }],
      [place(1)],
      [facility(1)],
      'en',
    )
    const ids = points.map((p) => p.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('a Map Location linked to a Place replaces that Place’s own marker', () => {
    // Populated relationship (map page)…
    const populated = mergeMapPoints(
      [{ id: 5, name: 'Hanuman Temple', category: 'temple', ...coords, place: place(1) as never }],
      [place(1)],
      [],
      'en',
    )
    expect(populated.map((p) => p.id)).toEqual(['location-5'])
    expect(populated[0]?.href).toBe('/en/places/temples/place-1')

    // …and a bare ID (homepage count at depth 0).
    const bare = mergeMapPoints(
      [{ id: 5, name: 'Hanuman Temple', category: 'temple', ...coords, place: 1 }],
      [place(1)],
      [],
      'en',
    )
    expect(bare).toHaveLength(1)
  })

  it('links each item to its category section', () => {
    const points = mergeMapPoints(
      [],
      [place(1)],
      [facility(2), facility(3, { category: 'clinic' }), facility(4, { category: 'bank' })],
      'kn',
    )
    expect(points.map((p) => p.href)).toEqual([
      '/kn/places/temples/place-1',
      '/kn/education/facility-2',
      '/kn/healthcare/facility-3',
      '/kn/facilities/facility-4',
    ])
  })

  it('does not link to unpublished documents', () => {
    const points = mergeMapPoints([], [place(1, { _status: 'draft' })], [], 'en')
    expect(points[0]?.href).toBeUndefined()
  })
})

describe('docPath sections', () => {
  it('routes Places and Facilities by category, others unchanged', () => {
    expect(docPath('places', 'x', 'en', 'temple')).toBe('/en/places/temples/x')
    expect(docPath('places', 'x', 'en', 'landmark')).toBe('/en/places/x')
    expect(docPath('facilities', 'x', 'en', 'college')).toBe('/en/education/x')
    expect(docPath('facilities', 'x', 'en', 'private-hospital')).toBe('/en/healthcare/x')
    expect(docPath('facilities', 'x', 'en', 'bus-stop')).toBe('/en/facilities/x')
    expect(docPath('facilities', 'x', 'en')).toBe('/en/facilities/x')
    expect(docPath('news', 'x', 'en', 'temple')).toBe('/en/news/x')
  })

  it('keeps the Place / Facility reference for "View on map" links, also via a Map Location', () => {
    const points = mergeMapPoints(
      [{ id: 7, name: 'Pin', category: 'temple', place: 2, ...coords }],
      [place(1), place(2)],
      [facility(3)],
      'en',
    )
    expect(points.map((p) => [p.id, p.ref])).toEqual([
      ['location-7', 'place-2'],
      ['place-1', 'place-1'],
      ['facility-3', 'facility-3'],
    ])
  })
})
