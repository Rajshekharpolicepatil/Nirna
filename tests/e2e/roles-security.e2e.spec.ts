import { expect, type APIRequestContext, request as pwRequest, test } from '@playwright/test'
import { getPayload, type Payload } from 'payload'

import config from '../../src/payload.config.js'

/**
 * Roles and permissions over REAL HTTP requests (REST; GraphQL is turned off), each person signed in with
 * their own token — mandatory test areas 1, 2, 3, 5, 6, 7 and 9. Accounts and records are made
 * here (local test database) and removed afterwards.
 */
const base = process.env.E2E_BASE_URL || 'http://localhost:3100'
const run = `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
/** Test passwords that share nothing with the account's name or email (the password rule refuses those). */
const pw = (n: string | number) => `Mango-tree-${[...String(n)].reduce((sum, c) => sum * 31 + c.charCodeAt(0), 7) % 100000}-Aa!`
let payload: Payload
const made = { users: [] as number[], residents: [] as number[], events: [] as number[] }
const acct = {
  admin: { email: `rs-admin-${run}@test.local`, password: pw('admin') },
  creator: { email: `rs-creator-${run}@test.local`, password: pw('creator') },
  assigned: { email: `rs-assigned-${run}@test.local`, password: pw('assigned') },
  resident: { email: `rs-res-${run}@test.local`, password: pw('res') },
  resident2: { email: `rs-res2-${run}@test.local`, password: pw('res2') },
}
const ids = { creator: 0, assigned: 0, resident: 0, resident2: 0, draftAssigned: 0, draftOther: 0 }

/** A request context that sends the person's token (like the admin or an API client would). */
async function signIn(collection: 'users' | 'residents', who: { email: string; password: string }): Promise<APIRequestContext> {
  const anon = await pwRequest.newContext()
  const res = await anon.post(`${base}/api/${collection}/login`, { data: who })
  expect(res.status(), `${who.email} signs in`).toBe(200)
  const { token } = await res.json()
  await anon.dispose()
  return pwRequest.newContext({ extraHTTPHeaders: { Authorization: `JWT ${token}` } })
}

const SECRETS = ['hash', 'salt', 'resetPasswordToken', 'resetPasswordExpiration', '_verificationToken', 'password', 'registrationKey']

test.describe('Roles over real HTTP', () => {
  test.describe.configure({ mode: 'serial', timeout: 150_000 })

  test.beforeAll(async () => {
    test.setTimeout(150_000)
    payload = await getPayload({ config })
    const user = async (data: Record<string, unknown>) => {
      const u = await payload.create({ collection: 'users', data: { accountStatus: 'active', ...data } as never })
      made.users.push(u.id)
      return u.id
    }
    await user({ ...acct.admin, name: 'RS Admin', role: 'super-admin' })
    ids.creator = await user({ ...acct.creator, name: 'RS Creator', role: 'staff', permissions: [{ module: 'events', viewScope: 'all', modifyScope: 'all', view: true, create: true }] })
    ids.assigned = await user({ ...acct.assigned, name: 'RS Assigned', role: 'staff', permissions: [{ module: 'events', viewScope: 'assigned', modifyScope: 'assigned', view: true, edit: true }] })
    for (const [key, who] of [['resident', acct.resident], ['resident2', acct.resident2]] as const) {
      const r = await payload.create({ collection: 'residents', data: { ...who, name: `RS ${key}`, accountStatus: 'active', _verified: true } as never })
      made.residents.push(r.id)
      ids[key] = r.id
    }
    const ev = async (name: string, assignedTo: number[] = []) => {
      const e = await payload.create({ collection: 'events', locale: 'en', data: { name, startDate: '2026-12-05T10:00:00.000Z', _status: 'draft', assignedTo } as never })
      made.events.push(e.id)
      return e.id
    }
    ids.draftAssigned = await ev(`Assigned draft ${run}`, [ids.assigned])
    ids.draftOther = await ev(`Other draft ${run}`)
  })

  test.afterAll(async () => {
    for (const id of made.events) await payload.delete({ collection: 'events', id }).catch(() => undefined)
    for (const id of made.residents) await payload.delete({ collection: 'residents', id }).catch(() => undefined)
    for (const id of made.users) await payload.delete({ collection: 'users', id }).catch(() => undefined)
  })

  test('Test 1 — Super Admin manages everything, but no password or secret ever comes back', async () => {
    const api = await signIn('users', acct.admin)
    const staff = await (await api.get(`${base}/api/users/${ids.creator}`)).json()
    const resident = await (await api.get(`${base}/api/residents/${ids.resident}`)).json()
    for (const doc of [staff, resident]) {
      expect(doc.email).toBeTruthy()
      for (const secret of SECRETS) expect(doc, secret).not.toHaveProperty(secret)
      expect(doc.emailChange ?? {}).not.toHaveProperty('tokenHash')
      expect(JSON.stringify(doc)).not.toContain(acct.resident.password)
    }
    const created = await api.post(`${base}/api/events?draft=true`, { data: { name: `Admin event ${run}`, startDate: '2026-12-06T10:00:00.000Z' } })
    expect(created.status()).toBe(201)
    made.events.push((await created.json()).doc.id)
    expect((await api.get(`${base}/api/audit-log?limit=1`)).status()).toBe(200)
    await api.dispose()
  })

  test('Tests 2 & 7 — staff with View + Create only: drafts yes; publishing, editing and admin data no', async () => {
    const api = await signIn('users', acct.creator)
    const draft = await api.post(`${base}/api/events?draft=true`, { data: { name: `Staff draft ${run}`, startDate: '2026-12-07T10:00:00.000Z' } })
    expect(draft.status()).toBe(201)
    const draftId = (await draft.json()).doc.id
    made.events.push(draftId)
    const publish = await api.post(`${base}/api/events`, { data: { name: `Staff live ${run}`, startDate: '2026-12-07T10:00:00.000Z', _status: 'published' } })
    expect(publish.status()).toBe(403)
    expect((await api.patch(`${base}/api/events/${draftId}`, { data: { _status: 'published' } })).ok()).toBe(false)
    expect((await api.delete(`${base}/api/events/${draftId}`)).ok()).toBe(false)
    expect((await api.get(`${base}/api/audit-log`)).status()).toBe(403)
    expect((await api.get(`${base}/api/residents`)).status()).toBe(403)
    // Cannot raise their own permissions or role.
    await api.patch(`${base}/api/users/${ids.creator}`, {
      data: { role: 'super-admin', permissions: [{ module: 'events', viewScope: 'all', modifyScope: 'all', view: true, create: true, edit: true, publish: true, delete: true }] },
    })
    const me = await payload.findByID({ collection: 'users', id: ids.creator })
    expect(me.role).toBe('staff')
    expect(me.permissions?.[0]?.publish).toBe(false)
    // GraphQL is turned off (Phase 1, K9): no way round the rules there, and the draft stays a draft.
    const gql = await api.post(`${base}/api/graphql`, { data: { query: `mutation { updateEvent(id: ${draftId}, data: { _status: published }) { id _status } }` } })
    expect(gql.status()).toBe(404)
    expect((await payload.findByID({ collection: 'events', id: draftId, draft: true }))._status).toBe('draft')
    await api.dispose()
  })

  test('Test 3 — "assigned records only": unassigned records cannot be read or changed by address or API', async () => {
    const api = await signIn('users', acct.assigned)
    expect((await api.get(`${base}/api/events/${ids.draftAssigned}?draft=true`)).status()).toBe(200)
    expect((await api.get(`${base}/api/events/${ids.draftOther}?draft=true`)).ok()).toBe(false)
    expect((await api.patch(`${base}/api/events/${ids.draftOther}?draft=true`, { data: { name: 'x' } })).ok()).toBe(false)
    const list = await (await api.get(`${base}/api/events?draft=true&locale=en&where[name][like]=${run}&limit=50`)).json()
    const seen = list.docs.map((d: { id: number }) => d.id)
    expect(seen).toContain(ids.draftAssigned)
    expect(seen).not.toContain(ids.draftOther)
    await api.dispose()
  })

  test('Test 5 — a signed-in resident reaches only their own data', async () => {
    const api = await signIn('residents', acct.resident)
    const list = await (await api.get(`${base}/api/residents`)).json()
    expect(list.docs.map((d: { id: number }) => d.id)).toEqual([ids.resident])
    expect((await api.get(`${base}/api/residents/${ids.resident2}`)).ok()).toBe(false)
    expect((await api.patch(`${base}/api/residents/${ids.resident2}`, { data: { name: 'x' } })).ok()).toBe(false)
    expect((await api.patch(`${base}/api/residents/${ids.resident}`, { data: { email: `stolen-${run}@test.local` } })).ok()).toBe(false)
    expect((await api.patch(`${base}/api/residents/${ids.resident}`, { data: { accountStatus: 'active', password: 'New-pass-123' } })).ok()).toBe(false)
    expect((await api.get(`${base}/api/users`)).status()).toBe(403)
    expect((await api.get(`${base}/api/audit-log`)).status()).toBe(403)
    expect((await api.post(`${base}/api/news`, { data: { title: 'x', category: 'village', coverageLocation: 'nirna' } })).ok()).toBe(false)
    const notes = await (await api.get(`${base}/api/notifications`)).json()
    for (const n of notes.docs ?? []) expect(n.recipientResident === ids.resident || n.recipientResident?.id === ids.resident).toBe(true)
    // Draft history of any collection is closed to residents.
    const versions = await api.get(`${base}/api/events/versions`)
    expect(versions.ok() ? (await versions.json()).docs : []).toHaveLength(0)
    await api.dispose()
  })

  test('Test 6 — a suspended account is refused at once, even with a valid token; reactivation restores it', async () => {
    const api = await signIn('users', acct.assigned)
    expect((await api.get(`${base}/api/events/${ids.draftAssigned}?draft=true`)).status()).toBe(200)
    await payload.update({ collection: 'users', id: ids.assigned, data: { accountStatus: 'suspended' } })
    expect((await api.get(`${base}/api/events/${ids.draftAssigned}?draft=true`)).ok()).toBe(false)
    const again = await (await pwRequest.newContext()).post(`${base}/api/users/login`, { data: acct.assigned })
    expect(again.ok()).toBe(false)
    await payload.update({ collection: 'users', id: ids.assigned, data: { accountStatus: 'active' } })
    const back = await signIn('users', acct.assigned)
    expect((await back.get(`${base}/api/events/${ids.draftAssigned}?draft=true`)).status()).toBe(200)
    // Permissions were kept through the suspension.
    expect((await payload.findByID({ collection: 'users', id: ids.assigned })).permissions?.[0]).toMatchObject({ module: 'events', viewScope: 'assigned', modifyScope: 'assigned', view: true, edit: true })
    await api.dispose()
    await back.dispose()
  })

  test('Test 9 — residents cannot open the admin; the public cannot read accounts, history or exports', async ({ page }) => {
    const anon = await pwRequest.newContext()
    for (const path of ['users', 'residents', 'audit-log', 'notifications', 'exports', 'payload-query-presets']) {
      const res = await anon.get(`${base}/api/${path}`)
      expect(res.ok() ? (await res.json()).docs : [], path).toHaveLength(0)
    }
    expect((await anon.post(`${base}/api/residents`, { data: { email: `reg-${run}@test.local`, password: 'x-Passw0rd!', name: 'API' } })).ok()).toBe(false)
    await anon.dispose()
    // A resident's session in the browser does not open the admin panel.
    await page.goto('/en/login')
    await expect(async () => {
      await page.getByLabel('Email address').fill(acct.resident.email)
      await page.getByLabel('Password', { exact: true }).fill(acct.resident.password)
      await page.getByRole('button', { name: 'Sign in' }).click()
      await expect(page).toHaveURL(/\/resident\/dashboard/, { timeout: 5000 })
    }).toPass({ timeout: 60_000 })
    // The admin never sees the resident's session (separate cookie): it asks for an admin sign-in.
    await page.goto('/admin')
    await expect(page).toHaveURL(/\/admin\/login/, { timeout: 30_000 })
  })

  test('an early "Sign in" (before the page is interactive) never puts the password in the address', async ({ browser }) => {
    // JavaScript off = the worst case of submitting before the page has loaded its code.
    const context = await browser.newContext({ javaScriptEnabled: false })
    const page = await context.newPage()
    await page.goto(`${base}/en/login`)
    await page.getByLabel('Email address').fill(acct.resident.email)
    await page.getByLabel('Password', { exact: true }).fill(acct.resident.password)
    await page.getByRole('button', { name: 'Sign in' }).click()
    await page.waitForLoadState()
    expect(page.url()).not.toContain('password')
    expect(page.url()).not.toContain(encodeURIComponent(acct.resident.password))
    await context.close()
  })
})
