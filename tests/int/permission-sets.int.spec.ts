import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { can } from '@/access/permissions'
import type { User } from '@/payload-types'
import config from '@/payload.config'

/**
 * December 2026 batch (LOCAL database only): permission SETS — several per person, linked (a change
 * to a set reaches everyone who has it), extra permissions on top, the wider record access winning —
 * and the new "Website pages" and "Village profile" permissions.
 */
let payload: Payload
let admin: User
const run = `pst${Date.now().toString(36)}`
const ids = { users: [] as number[], places: [] as number[], presets: [] as number[], pages: [] as number[] }
const pw = (k: number) => `Tamarind-${k}-grove-71!Qz`
const as = (user: unknown) => ({ overrideAccess: false as const, user: user as User })
const reload = async (id: number) => (await payload.findByID({ collection: 'users', id, depth: 0 })) as User
let n = 0

const row = (module: string, switches: Record<string, boolean>, scope = 'all') => ({
  module,
  viewScope: scope,
  modifyScope: scope,
  view: false,
  create: false,
  edit: false,
  publish: false,
  delete: false,
  ...switches,
})

async function set(name: string, permissions: ReturnType<typeof row>[], role = 'staff') {
  const doc = await payload.create({ collection: 'permission-presets', data: { name: `${name} ${run}`, role, permissions } as never })
  ids.presets.push(doc.id)
  return doc
}

async function staff(data: Record<string, unknown>) {
  const k = ++n
  const u = await payload.create({
    collection: 'users',
    data: { email: `pst-${k}-${run}@test.local`, password: pw(k), name: `Staff ${k}`, lastName: 'Test', role: 'staff', accountStatus: 'active', ...data } as never,
  })
  ids.users.push(u.id)
  return reload(u.id)
}

async function place(tag: string, extra: Record<string, unknown> = {}) {
  const doc = await payload.create({
    collection: 'places',
    data: { name: `Place ${tag} ${run}`, slug: `pst-${tag}-${run}-${++n}`, category: 'temple', _status: 'draft', ...extra } as never,
  })
  ids.places.push(doc.id)
  return doc
}

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  const a = await payload.create({
    collection: 'users',
    data: { email: `pst-admin-${run}@test.local`, password: pw(0), name: 'Sets', lastName: 'Admin', role: 'super-admin', accountStatus: 'active' } as never,
  })
  ids.users.push(a.id)
  admin = await reload(a.id)
})

afterAll(async () => {
  for (const id of ids.pages) await payload.delete({ collection: 'pages', id }).catch(() => undefined)
  for (const id of ids.places) await payload.delete({ collection: 'places', id }).catch(() => undefined)
  for (const id of ids.users) {
    await payload.update({ collection: 'users', id, data: { accountStatus: 'deactivated' } as never }).catch(() => undefined)
    await payload.delete({ collection: 'users', id }).catch(() => undefined)
  }
  for (const id of ids.presets) await payload.delete({ collection: 'permission-presets', id }).catch(() => undefined)
})

describe('Permission sets', () => {
  it('several sets at once, plus extra permissions for this person: everything adds up', async () => {
    const news = await set('News desk', [row('news', { view: true, create: true })])
    const events = await set('Events desk', [row('events', { view: true, edit: true })])
    const u = await staff({ permissionSets: [news.id, events.id], permissions: [row('announcements', { view: true })] })
    expect(can(u, 'news', 'create')).toBe(true)
    expect(can(u, 'events', 'edit')).toBe(true)
    expect(can(u, 'announcements', 'view')).toBe(true)
    expect(can(u, 'news', 'publish')).toBe(false)
    expect(can(u, 'meetings', 'view')).toBe(false)
    // The read-only summary on the account says where each permission comes from.
    const shown = (await payload.findByID({ collection: 'users', id: u.id, depth: 0, ...as(admin) })) as User & { permissionSummary?: string }
    expect(shown.permissionSummary).toContain(`News: View, Create — All records (from Role: News desk ${run})`)
    expect(shown.permissionSummary).toContain('Announcements and emergency alerts: View — All records (from This person)')
  })

  it('sets are linked: changing a set changes everyone who has it, at once', async () => {
    const desk = await set('Linked desk', [row('news', { view: true })])
    const a = await staff({ permissionSets: [desk.id] })
    const b = await staff({ permissionSets: [desk.id] })
    const other = await staff({ permissions: [row('news', { view: true })] })
    expect(can(a, 'news', 'publish')).toBe(false)
    await payload.update({ collection: 'permission-presets', id: desk.id, data: { permissions: [row('news', { view: true, publish: true })] } as never, ...as(admin) })
    expect(can(await reload(a.id), 'news', 'publish')).toBe(true)
    expect(can(await reload(b.id), 'news', 'publish')).toBe(true)
    expect(can(await reload(other.id), 'news', 'publish')).toBe(false)
    // A deleted set takes its permissions with it.
    await payload.delete({ collection: 'permission-presets', id: desk.id, ...as(admin) })
    expect(can(await reload(a.id), 'news', 'view')).toBe(false)
  })

  it('the wider record access wins, and limited ones add up', async () => {
    const mine = await place('assigned')
    const picked = await place('picked')
    const neither = await place('neither')
    const assignedOnly = await set('Places assigned', [row('places', { view: true, edit: true }, 'assigned')])
    const u = await staff({
      permissionSets: [assignedOnly.id],
      permissions: [{ ...row('places', { view: true, edit: true }, 'selected'), selectedRecords: [{ relationTo: 'places', value: picked.id }] }],
    })
    await payload.update({ collection: 'places', id: mine.id, data: { assignedTo: [u.id] } as never })
    const seen = await payload.find({ collection: 'places', where: { id: { in: [mine.id, picked.id, neither.id] } }, draft: true, ...as(u) })
    expect(seen.docs.map((d) => d.id).sort()).toEqual([mine.id, picked.id].sort())
    // A set giving all places makes all of them reachable.
    const everything = await set('Places all', [row('places', { view: true })])
    await payload.update({ collection: 'users', id: u.id, data: { permissionSets: [assignedOnly.id, everything.id] } as never, ...as(admin) })
    const all = await payload.find({ collection: 'places', where: { id: { in: [mine.id, picked.id, neither.id] } }, draft: true, ...as(await reload(u.id)) })
    expect(all.totalDocs).toBe(3)
  })

  it('the final permissions cannot be written directly; a reporter-type set gives a staff member nothing; the old Super Admin preset cannot be chosen', async () => {
    const reporterSet = await set('Reporter set', [row('meetings', { view: true })], 'reporter')
    const withReporterSet = await staff({ permissionSets: [reporterSet.id] })
    expect(can(withReporterSet, 'meetings', 'view')).toBe(false)
    const superPreset = await set('Super preset', [], 'super-admin')
    await expect(staff({ permissionSets: [superPreset.id] })).rejects.toThrow(/Roles/)
    const u = await staff({})
    await payload.update({
      collection: 'users',
      id: u.id,
      data: { effectivePermissions: [row('finance', { view: true, edit: true })] } as never,
      ...as(admin),
    })
    expect(can(await reload(u.id), 'finance', 'view')).toBe(false)
  })
})

describe('Website pages and Village profile permissions', () => {
  it('staff with Website pages save drafts; only Publish puts a page live; others see no drafts', async () => {
    const editor = await staff({ permissions: [row('pages', { view: true, create: true, edit: true })] })
    const outsider = await staff({ permissions: [row('news', { view: true })] })
    const page = await payload.create({
      collection: 'pages',
      data: { title: `Draft page ${run}`, slug: `pst-page-${run}`, _status: 'draft' } as never,
      draft: true,
      ...as(editor),
    })
    ids.pages.push(page.id)
    await expect(
      payload.update({ collection: 'pages', id: page.id, data: { _status: 'published' } as never, ...as(editor) }),
    ).rejects.toThrow(/permission to publish/)
    expect((await payload.find({ collection: 'pages', where: { id: { equals: page.id } }, draft: true, ...as(outsider) })).totalDocs).toBe(0)
    const publisher = await staff({ permissions: [row('pages', { view: true, edit: true, publish: true })] })
    await payload.update({ collection: 'pages', id: page.id, data: { _status: 'published' } as never, ...as(publisher) })
    expect((await payload.findByID({ collection: 'pages', id: page.id, depth: 0 }))._status).toBe('published')
    // Deleting a page stays with the Super Admin.
    const deleter = await staff({ permissions: [row('pages', { view: true, delete: true })] })
    await expect(payload.delete({ collection: 'pages', id: page.id, ...as(deleter) })).rejects.toThrow()
  })

  it('Village profile: Edit saves it, View alone does not', async () => {
    const viewer = await staff({ permissions: [row('village-profile', { view: true })] })
    const editor = await staff({ permissions: [row('village-profile', { view: true, edit: true })] })
    const before = await payload.findGlobal({ slug: 'village-profile', depth: 0 })
    await expect(payload.updateGlobal({ slug: 'village-profile', data: {} as never, ...as(viewer) })).rejects.toThrow()
    await payload.updateGlobal({ slug: 'village-profile', data: {} as never, ...as(editor) })
    const after = await payload.findGlobal({ slug: 'village-profile', depth: 0 })
    expect(after.updatedAt).not.toBe(before.updatedAt)
  })

  it('Website pages and Village profile only work on "All records"', async () => {
    await expect(staff({ permissions: [row('pages', { view: true }, 'assigned')] })).rejects.toThrow(/Extra permissions/)
  })
})
