import { describe, expect, it } from 'vitest'

import { directionsUrl, docPath } from '@/utilities/routes'

describe('docPath', () => {
  it('serves section pages at their nested address', () => {
    expect(docPath('pages', 'temples', 'en')).toBe('/en/places/temples')
    expect(docPath('pages', 'places', 'kn')).toBe('/kn/places')
  })

  it('keeps other pages at /<locale>/<slug> and the homepage at /<locale>', () => {
    expect(docPath('pages', 'about', 'en')).toBe('/en/about')
    expect(docPath('pages', 'home', 'kn')).toBe('/kn')
  })

  it('puts temples under /places/temples and facilities in their section', () => {
    expect(docPath('places', 'hanuman-temple', 'en', 'temple')).toBe(
      '/en/places/temples/hanuman-temple',
    )
    expect(docPath('facilities', 'phc', 'kn', 'government-hospital')).toBe('/kn/healthcare/phc')
  })
})

describe('directionsUrl', () => {
  it('builds a Google Maps directions link to the coordinates', () => {
    expect(directionsUrl(17.9, 77.5)).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=17.9,77.5',
    )
  })
})
