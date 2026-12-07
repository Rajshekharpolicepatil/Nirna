import { createLocalReq, getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { blankUntilVerified } from '@/access/fieldRead'
import { EXPORT_REFUSED_MESSAGE } from '@/auth/accountExport'
import { startEmailChange } from '@/auth/emailChange'

import type { Resident, User } from '@/payload-types'
import config from '@/payload.config'

/**
 * Phase 1 access fixes, checked as each kind of account would call the API (Payload's Local API with
 * `overrideAccess: false` and that person as the user — the same rules REST and GraphQL apply).
 * LOCAL test database; everything created here is removed afterwards.
 */
let payload: Payload
const run = `p1${Date.now().toString(36)}`
const PASSWORD = 'Banyan-shade-4417-Kq'
const ids = { users: [] as number[], residents: [] as number[] }

let superAdmin: User
let staff: User
let reporter: User
let resident: Resident

const as = (user: User | Resident, collection: 'users' | 'residents') => ({
  overrideAccess: false as const,
  user: { ...user, collection } as never,
})

async function makeUser(role: User['role'], tag: string, extra: Record<string, unknown> = {}) {
  const u = await payload.create({
    collection: 'users',
    data: { email: `p1-${tag}-${run}@test.local`, password: PASSWORD, name: `Phase One ${tag}`, role, accountStatus: 'active', ...extra } as never,
  })
  ids.users.push(u.id)
  // New accounts start as "invited"; make them active for the tests.
  return (await payload.update({ collection: 'users', id: u.id, data: { accountStatus: 'active' } as never })) as User
}

async function makeResident(tag: string, accountStatus: Resident['accountStatus'] = 'active') {
  const r = await payload.create({
    collection: 'residents',
    data: { email: `p1-res-${tag}-${run}@test.local`, password: PASSWORD, name: `Phase One Resident ${tag}`, accountStatus, _verified: true } as never,
    disableVerificationEmail: true,
  })
  ids.residents.push(r.id)
  return r
}

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  superAdmin = await makeUser('super-admin', 'sa')
  staff = await makeUser('staff', 'staff', { permissions: [{ module: 'events', viewScope: 'all', modifyScope: 'all', view: true, create: true }] })
  reporter = await makeUser('reporter', 'rep', { coverageLocation: 'nirna' })
  resident = await makeResident('active')
})

afterAll(async () => {
  for (const id of ids.users) await payload.delete({ collection: 'users', id }).catch(() => undefined)
  for (const id of ids.residents) await payload.delete({ collection: 'residents', id }).catch(() => undefined)
})

describe('K4 — document locks are for admin accounts only', () => {
  it('a resident can neither list, create nor remove locks; admin accounts can', async () => {
    const locks = 'payload-locked-documents' as const
    await expect(payload.find({ collection: locks, ...as(resident, 'residents') })).rejects.toThrow()
    await expect(
      payload.create({ collection: locks, data: { globalSlug: 'header', user: { relationTo: 'residents', value: resident.id } } as never, ...as(resident, 'residents') }),
    ).rejects.toThrow()

    const lock = await payload.create({
      collection: locks,
      data: { globalSlug: 'header', user: { relationTo: 'users', value: staff.id } } as never,
      ...as(staff, 'users'),
    })
    await expect(payload.delete({ collection: locks, id: lock.id, ...as(resident, 'residents') })).rejects.toThrow()
    await expect(payload.find({ collection: locks, ...as(reporter, 'users') })).resolves.toBeTruthy()
    await payload.delete({ collection: locks, id: lock.id, ...as(superAdmin, 'users') })
  })
})

describe('K5 — names and wards cannot carry spreadsheet formulas', () => {
  it('refused through the API for the resident and for the Super Admin; normal values accepted', async () => {
    const r = await makeResident('csv')
    for (const [field, value] of [
      ['name', '=HYPERLINK("https://evil.example","Click")'],
      ['name', '+SUM(1,2)'],
      ['ward', '=1+1'],
      ['ward', '@evil'],
    ] as const) {
      await expect(payload.update({ collection: 'residents', id: r.id, data: { [field]: value } as never, ...as(r, 'residents') }), `${field} ${value}`).rejects.toThrow()
      await expect(payload.update({ collection: 'residents', id: r.id, data: { [field]: value } as never, ...as(superAdmin, 'users') }), `${field} ${value}`).rejects.toThrow()
    }
    const ok = await payload.update({ collection: 'residents', id: r.id, data: { name: "Lakshmi D'Souza", ward: 'Ward 3' } as never, ...as(r, 'residents') })
    expect(ok).toMatchObject({ name: "Lakshmi D'Souza", ward: 'Ward 3' })
  })
})

describe('K6 — an email change warns the current address', () => {
  it('the current address gets a notice; the new one gets the link; a taken address gets nothing', async () => {
    const r = await makeResident('mail')
    const other = await makeResident('taken')
    const sent: { to: string; subject: string; html: string }[] = []
    const spy = vi.spyOn(payload, 'sendEmail').mockImplementation(async (m) => {
      sent.push(m as never)
      return undefined as never
    })
    try {
      const newEmail = `p1-new-${run}@test.local`
      expect(await startEmailChange(payload, r, newEmail)).toBe('sent')
      expect(sent.map((m) => m.to)).toEqual([r.email, newEmail])
      expect(sent[0].html).not.toContain(newEmail) // the notice never reveals the new address
      expect(sent[1].html).toMatch(/confirm-email\?token=[a-f0-9]{64}/)

      sent.length = 0
      expect(await startEmailChange(payload, r, other.email)).toBe('sent')
      expect(sent.map((m) => m.to)).toEqual([r.email])
    } finally {
      spy.mockRestore()
    }
  })
})

describe('K8 — a suspended resident loses API access at once, even with a session', () => {
  it('reading or changing the profile and notifications is refused; an active resident still can', async () => {
    const r = await makeResident('susp')
    await payload.create({ collection: 'notifications', data: { title: `K8 ${run}`, category: 'announcement', language: 'en', recipientResident: r.id } as never })
    // What Payload hands the access rules on the next request once the Super Admin suspends the account.
    for (const accountStatus of ['suspended', 'deleted', 'pending-verification'] as const) {
      const asSuspended = as({ ...r, accountStatus }, 'residents')
      const own = await payload.find({ collection: 'residents', where: { id: { equals: r.id } }, ...asSuspended }).catch(() => ({ docs: [] }))
      expect(own.docs, accountStatus).toHaveLength(0)
      const notes = await payload.find({ collection: 'notifications', ...asSuspended }).catch(() => ({ docs: [] }))
      expect(notes.docs, accountStatus).toHaveLength(0)
      await expect(payload.update({ collection: 'residents', id: r.id, data: { ward: 'Ward 9' } as never, ...asSuspended }), accountStatus).rejects.toThrow()
    }
    for (const accountStatus of ['active', 'deletion-requested'] as const) {
      const ok = as({ ...r, accountStatus }, 'residents')
      expect((await payload.find({ collection: 'residents', where: { id: { equals: r.id } }, ...ok })).docs, accountStatus).toHaveLength(1)
      expect((await payload.find({ collection: 'notifications', ...ok })).docs.length, accountStatus).toBeGreaterThan(0)
    }
    await payload.delete({ collection: 'notifications', where: { recipientResident: { equals: r.id } } })
  })
})

describe('K10 — account exports are for the Super Admin only, also through their endpoints', () => {
  it('download and preview refuse a resident, a reporter and staff; the Super Admin gets the CSV', async () => {
    const endpoints = payload.collections.exports.config.endpoints || []
    const call = async (path: string, user: User | Resident, collection: 'users' | 'residents') => {
      const endpoint = endpoints.find((e) => e.path === path)!
      const req = await createLocalReq({ user: { ...user, collection } as never }, payload)
      const body = { data: { collectionSlug: 'users', format: 'csv', fields: ['id', 'email'], limit: 5, page: 1 } }
      Object.assign(req, { json: async () => body, data: body.data })
      return endpoint.handler(req)
    }
    for (const path of ['/download', '/export-preview']) {
      for (const [who, user, collection] of [
        ['resident', resident, 'residents'],
        ['reporter', reporter, 'users'],
        ['staff', staff, 'users'],
      ] as const) {
        const res = await call(path, user, collection)
        expect(res.status, `${path} ${who}`).toBe(403)
        expect(await res.json()).toEqual({ errors: [{ message: EXPORT_REFUSED_MESSAGE }] })
      }
    }
    const ok = await call('/download', superAdmin, 'users')
    expect(ok.status).toBe(200)
    expect(await ok.text()).toContain('email')
  })
})

describe('K12 — unverified and internal details stay out of the public API', () => {
  const anon = { overrideAccess: false as const, user: null, fallbackLocale: false as const }
  const text = (t: string) => ({
    root: { type: 'root', version: 1, direction: null, format: '', indent: 0, children: [
      { type: 'paragraph', version: 1, direction: null, format: '', indent: 0, children: [{ type: 'text', version: 1, text: t, detail: 0, format: 0, mode: 'normal', style: '' }] },
    ] },
  })

  it('places: coordinates only when verified; history only in the language it is verified in; no source notes', async () => {
    const place = await payload.create({
      collection: 'places',
      locale: 'en',
      data: {
        name: `K12 Temple ${run}`, category: 'temple', _status: 'published',
        latitude: 17.9, longitude: 77.5, coordinatesVerified: false, coordinatesSource: 'guess from a photo',
        history: text('Checked history'), historyVerified: true,
        significance: text('Unchecked story'), significanceVerified: false,
        source: 'a neighbour said so',
      } as never,
    })
    await payload.update({ collection: 'places', id: place.id, locale: 'kn', data: { name: `K12 ದೇವಾಲಯ ${run}`, history: text('ಪರಿಶೀಲಿಸದ'), historyVerified: false } as never })
    try {
      const en = await payload.findByID({ collection: 'places', id: place.id, locale: 'en', ...anon })
      expect(en).not.toHaveProperty('latitude')
      expect(en).not.toHaveProperty('longitude')
      expect(en).not.toHaveProperty('coordinatesSource')
      expect(en).not.toHaveProperty('source')
      expect(JSON.stringify(en.history)).toContain('Checked history') // verified in English: shown
      expect(en.significance ?? null).toBeNull()
      const kn = await payload.findByID({ collection: 'places', id: place.id, locale: 'kn', ...anon })
      expect(kn.history ?? null).toBeNull() // not verified in Kannada
      // All languages at once must not fail (a read rule on this kind of field made Payload crash).
      const all = await payload.find({ collection: 'places', where: { id: { equals: place.id } }, locale: 'all', ...anon })
      expect(JSON.stringify(all)).not.toContain('ಪರಿಶೀಲಿಸದ')
      expect(JSON.stringify(all)).not.toContain('Unchecked story')

      // Once verified, the public gets them; an admin account always does.
      await payload.update({ collection: 'places', id: place.id, data: { coordinatesVerified: true } as never })
      expect(await payload.findByID({ collection: 'places', id: place.id, locale: 'en', ...anon })).toMatchObject({ latitude: 17.9, longitude: 77.5 })
      expect(await payload.findByID({ collection: 'places', id: place.id, locale: 'kn', ...as(staff, 'users') })).toMatchObject({ source: 'a neighbour said so' })
    } finally {
      await payload.delete({ collection: 'places', id: place.id })
    }
  })

  it('departments and the village profile: contact details only when verified', async () => {
    const dept = await payload.create({
      collection: 'departments',
      locale: 'kn',
      data: { name: `K12 ಕಚೇರಿ ${run}`, type: 'panchayat', status: 'active', contact: { phone: '9999900000', email: 'k12@test.local', verified: false } } as never,
    })
    try {
      const pub = await payload.findByID({ collection: 'departments', id: dept.id, locale: 'kn', ...anon })
      expect(JSON.stringify(pub)).not.toContain('9999900000')
      await payload.update({ collection: 'departments', id: dept.id, data: { contact: { phone: '9999900000', email: 'k12@test.local', verified: true } } as never })
      expect((await payload.findByID({ collection: 'departments', id: dept.id, locale: 'kn', ...anon })).contact).toMatchObject({ phone: '9999900000' })
    } finally {
      await payload.delete({ collection: 'departments', id: dept.id })
    }
    const profile = await payload.findGlobal({ slug: 'village-profile', locale: 'en', ...anon })
    await expect(payload.findGlobal({ slug: 'village-profile', locale: 'all', ...anon })).resolves.toBeTruthy()
    const raw = await payload.findGlobal({ slug: 'village-profile', locale: 'en' })
    if (!(raw as { contactVerified?: boolean }).contactVerified) {
      expect(profile).not.toHaveProperty('contactPhone')
      expect(profile).not.toHaveProperty('contactEmail')
    }
  })

  it('news: the sync’s internal keys and review notes are not public', async () => {
    const doc = await payload.create({
      collection: 'news',
      locale: 'en',
      data: { title: `K12 news ${run}`, category: 'village', coverageLocation: 'nirna', newsOrigin: 'reporter', status: 'published', dedupeKey: `k12-${run}`, reviewNote: 'held: duplicate?', externalArticleId: `ext-${run}` } as never,
    })
    try {
      const pub = await payload.findByID({ collection: 'news', id: doc.id, locale: 'en', ...anon })
      for (const field of ['dedupeKey', 'reviewNote', 'externalArticleId']) expect(JSON.stringify(pub), field).not.toContain(field === 'dedupeKey' ? `k12-${run}` : field === 'reviewNote' ? 'held: duplicate?' : `ext-${run}`)
      expect(JSON.stringify(await payload.findByID({ collection: 'news', id: doc.id, locale: 'en', ...as(reporter, 'users') }))).toContain(`k12-${run}`)
    } finally {
      await payload.delete({ collection: 'news', id: doc.id, trash: true }).catch(() => payload.delete({ collection: 'news', id: doc.id }))
    }
  })
})

describe('K12 — per-language text with all languages at once', () => {
  it('each language is checked against its own checkbox', () => {
    const hook = blankUntilVerified('historyVerified')
    const kn = { root: 'kn text' }
    const en = { root: 'en text' }
    const siblingData = { history: { kn, en }, historyVerified: { kn: false, en: true } }
    const call = (value: unknown, user: unknown = null) =>
      hook({ field: { name: 'history' }, req: { user }, siblingData, value } as never)
    expect(call(en)).toBe(en)
    expect(call(kn)).toBeNull()
    expect(call(kn, { ...staff, collection: 'users' })).toBe(kn) // admin accounts see drafts of the text
    expect(hook({ field: { name: 'history' }, req: { user: null }, siblingData: { historyVerified: true }, value: en } as never)).toBe(en)
    expect(hook({ field: { name: 'history' }, req: { user: null, locale: 'kn' }, siblingData: { history: kn, historyVerified: { kn: false, en: true } }, value: kn } as never)).toBeNull()
    expect(hook({ field: { name: 'history' }, req: { user: null, locale: 'en' }, siblingData: { history: en, historyVerified: { kn: false, en: true } }, value: en } as never)).toBe(en)
    expect(hook({ field: { name: 'history' }, req: { user: null }, siblingData: { historyVerified: false }, value: en } as never)).toBeNull()
  })
})

describe('K14 — admin accounts cannot change their own sign-in email', () => {
  it('staff and reporters keep their email when they try; the Super Admin can change it', async () => {
    for (const [who, user] of [['staff', staff], ['reporter', reporter]] as const) {
      const before = (await payload.findByID({ collection: 'users', id: user.id })).email
      // Payload drops a field the caller may not change (the rest of the update goes through).
      await payload.update({ collection: 'users', id: user.id, data: { email: `p1-hijack-${who}-${run}@test.local` } as never, ...as(user, 'users') }).catch(() => undefined)
      expect((await payload.findByID({ collection: 'users', id: user.id })).email, who).toBe(before)
    }
    const target = await makeUser('staff', 'renamed')
    const moved = `p1-renamed-new-${run}@test.local`
    await payload.update({ collection: 'users', id: target.id, data: { email: moved } as never, ...as(superAdmin, 'users') })
    expect((await payload.findByID({ collection: 'users', id: target.id })).email).toBe(moved)
  })
})
