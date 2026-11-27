import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import config from '@/payload.config'

/**
 * Phase 3, Stage 3.0 — bug B1: a new record saved first in Kannada (the admin's default language)
 * gets a web address, through Payload itself. LOCAL test database; everything is removed after.
 */
let payload: Payload
const run = `sg${Date.now().toString(36)}`
const made: { collection: 'places' | 'facilities' | 'events' | 'news'; id: number }[] = []

beforeAll(async () => {
  payload = await getPayload({ config: await config })
})
afterAll(async () => {
  for (const { collection, id } of made) await payload.delete({ collection, id, overrideAccess: true }).catch(() => undefined)
})

const create = async (collection: 'places' | 'facilities' | 'events', locale: 'kn' | 'en', data: Record<string, unknown>) => {
  const doc = await payload.create({ collection, locale, data: data as never, overrideAccess: true })
  made.push({ collection, id: doc.id })
  return doc as { id: number; slug: string }
}

describe('automatic web address (slug)', () => {
  it('a place saved first in Kannada gets its name spelled in Latin letters', async () => {
    const doc = await create('places', 'kn', { name: `ಹನುಮಾನ್ ದೇವಸ್ಥಾನ ${run}`, category: 'temple' })
    expect(doc.slug).toBe(`hanuman-devasthana-${run}`)
  })

  it('English, when it is there, is used as before', async () => {
    const doc = await create('places', 'en', { name: `Old Well ${run}`, category: 'landmark' })
    expect(doc.slug).toBe(`old-well-${run}`)
  })

  it('a generated address already in use gets -2, -3…; a typed one is kept as typed', async () => {
    const a = await create('facilities', 'kn', { name: `ಸರ್ಕಾರಿ ಶಾಲೆ ${run}`, category: 'government-school' })
    const b = await create('facilities', 'kn', { name: `ಸರ್ಕಾರಿ ಶಾಲೆ ${run}`, category: 'government-school' })
    const c = await create('facilities', 'kn', { name: `ಸರ್ಕಾರಿ ಶಾಲೆ ${run}`, category: 'government-school' })
    expect([a.slug, b.slug, c.slug]).toEqual([`sarkari-shale-${run}`, `sarkari-shale-${run}-2`, `sarkari-shale-${run}-3`])
    const typed = await create('events', 'kn', { name: `ಜಾತ್ರೆ ${run}`, slug: `Village Fair ${run}`, startDate: new Date().toISOString() })
    expect(typed.slug).toBe(`village-fair-${run}`)
  })

  it('editing in Kannada later keeps the address (links do not break)', async () => {
    const doc = await create('places', 'kn', { name: `ಕೆರೆ ${run}`, category: 'landmark' })
    const after = await payload.update({ collection: 'places', id: doc.id, locale: 'kn', data: { name: `ದೊಡ್ಡ ಕೆರೆ ${run}` } as never, overrideAccess: true })
    expect(after.slug).toBe(doc.slug)
  })

  it('News keeps its dated address for Kannada-only articles (unchanged behaviour)', async () => {
    const doc = await payload.create({ collection: 'news', locale: 'kn', data: { title: `ಗ್ರಾಮ ಸುದ್ದಿ ${run}` } as never, overrideAccess: true })
    made.push({ collection: 'news', id: doc.id })
    expect(doc.slug).toMatch(/^news-\d{8}-[a-z0-9]{4}$/)
  })
})
