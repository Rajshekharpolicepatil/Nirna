import { describe, expect, it } from 'vitest'

import { mergeMapPoints } from '@/blocks/VillageMap/mergeMapPoints'
import { religiousCategories, placeCategories } from '@/collections/Places'
import { MapLocations } from '@/collections/MapLocations'
import { SECTIONS } from '@/components/places/sections'
import { colorFor, groupForCategory, iconPath, MAP_CATEGORY_ICONS, MAP_GROUP_ICONS, MAP_GROUPS } from '@/components/map/config'
import { docPath } from '@/utilities/routes'

/**
 * Temple, Church and Masjid: one central list, no duplicates, each with its own icon, all in the
 * places-of-worship section and map group.
 */
const coords = { latitude: 17.68, longitude: 77.31, coordinatesVerified: true }
const place = (id: number, category: string) => ({
  id,
  name: `Place ${id}`,
  slug: `place-${id}`,
  category: category as 'temple',
  _status: 'published' as const,
  ...coords,
})

describe('places of worship', () => {
  it('Temple, Church and Masjid are each offered once, for Places and Map Locations alike', () => {
    expect(religiousCategories.map((c) => c.value)).toEqual(['temple', 'church', 'masjid'])
    const placeValues = placeCategories.map((c) => c.value)
    expect(new Set(placeValues).size).toBe(placeValues.length)
    for (const v of ['temple', 'church', 'masjid', 'historical', 'landmark', 'public']) expect(placeValues).toContain(v)

    const field = MapLocations.fields.find((f) => 'name' in f && f.name === 'category') as { options: { value: string }[] }
    const locationValues = field.options.map((o) => o.value)
    expect(new Set(locationValues).size).toBe(locationValues.length)
    for (const v of ['temple', 'church', 'masjid']) expect(locationValues).toContain(v)
  })

  it('each has its own, different marker icon, in the same map group', () => {
    const icons = ['temple', 'church', 'masjid'].map((c) => iconPath('temples', c))
    expect(new Set(icons).size).toBe(3)
    expect(iconPath('temples', 'temple')).toBe(MAP_GROUP_ICONS.temples)
    for (const c of ['temple', 'church', 'masjid']) {
      expect(groupForCategory(c)).toBe('temples')
      expect(MAP_CATEGORY_ICONS[c]).toBeTruthy()
    }
    // Own colours: temple orange (the group's), masjid dark green, church deep maroon — all different,
    // and different from every group colour except the temples' own orange.
    expect(colorFor('temples', 'temple')).toBe(MAP_GROUPS.temples.color)
    expect(colorFor('temples', 'masjid')).toBe('#14532d')
    expect(colorFor('temples', 'church')).toBe('#7a1f3d')
    const groupColours = Object.values(MAP_GROUPS).map((g) => g.color)
    for (const c of ['church', 'masjid']) expect(groupColours).not.toContain(colorFor('temples', c))
    // Every other category keeps its group's icon.
    expect(iconPath('education', 'college')).toBe(MAP_GROUP_ICONS.education)
  })

  it('churches and masjids live in the places-of-worship section, like temples', () => {
    expect(SECTIONS.temples.categories).toEqual(['temple', 'church', 'masjid'])
    expect(docPath('places', 'st-mary', 'en', 'church')).toBe('/en/places/temples/st-mary')
    expect(docPath('places', 'jama', 'kn', 'masjid')).toBe('/kn/places/temples/jama')
    expect(docPath('places', 'old-fort', 'en', 'historical')).toBe('/en/places/old-fort')
  })

  it('map points carry their own category, for the icon', () => {
    const points = mergeMapPoints([], [place(1, 'temple'), place(2, 'church'), place(3, 'masjid')], [], 'en')
    expect(points.map((p) => [p.id, p.group, p.category])).toEqual([
      ['place-1', 'temples', 'temple'],
      ['place-2', 'temples', 'church'],
      ['place-3', 'temples', 'masjid'],
    ])
  })
})
