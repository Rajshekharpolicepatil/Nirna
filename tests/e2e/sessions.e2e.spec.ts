import { type BrowserContext, expect, type Page, test } from '@playwright/test'
import { getPayload, type Payload } from 'payload'

import config from '../../src/payload.config.js'

/**
 * Separate sessions: an admin account (Users) and a resident (Residents) signed in in the SAME
 * browser stay independent — signing in/out, suspension, password reset, "sign out everywhere"
 * and expiry affect only the account concerned. LOCAL database only.
 */
const base = process.env.E2E_BASE_URL || 'http://localhost:3100'
const run = `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
let payload: Payload
const made = { users: [] as number[], residents: [] as number[] }

type Pair = { admin: { id: number; email: string; password: string }; resident: { id: number; email: string; password: string } }

async function makePair(n: string): Promise<Pair> {
  const admin = { email: `ses-admin-${n}-${run}@test.local`, password: `pw-${run}-${n}-A!a` }
  const resident = { email: `ses-res-${n}-${run}@test.local`, password: `pw-${run}-${n}-R!a` }
  const u = await payload.create({ collection: 'users', data: { ...admin, name: `Session Admin ${n}`, role: 'super-admin', accountStatus: 'active' } })
  const r = await payload.create({ collection: 'residents', data: { ...resident, name: `Session Resident ${n}`, accountStatus: 'active', _verified: true } as never })
  made.users.push(u.id)
  made.residents.push(r.id)
  return { admin: { id: u.id, ...admin }, resident: { id: r.id, ...resident } }
}

/** Sign both in, in one browser context (cookies shared, like one person's browser). */
async function signInBoth(context: BrowserContext, p: Pair) {
  const a = await context.request.post(`${base}/api/users/login`, { data: { email: p.admin.email, password: p.admin.password } })
  expect(a.status(), 'admin signs in').toBe(200)
  const r = await context.request.post(`${base}/api/residents/login`, { data: { email: p.resident.email, password: p.resident.password } })
  expect(r.status(), 'resident signs in').toBe(200)
  return r
}

const cookieNames = async (context: BrowserContext) => (await context.cookies(base)).map((c) => c.name).sort()

/** Is the admin panel open for this browser? Waits for a definite sign either way. */
async function adminSignedIn(page: Page) {
  await page.goto('/admin')
  const signedIn = page.locator('a[href="/admin/account"]').first()
  const signInForm = page.locator('input[type="email"]').first()
  await expect(signedIn.or(signInForm)).toBeVisible({ timeout: 60_000 })
  return signedIn.isVisible()
}

/** Is the Resident Dashboard open (not bounced to /login)? */
async function residentSignedIn(page: Page) {
  await page.goto('/en/resident/dashboard')
  await page.waitForLoadState('domcontentloaded')
  return /\/resident\/dashboard/.test(page.url())
}

const rawSessions = async (collection: 'users' | 'residents', id: number) =>
  (((await payload.db.findOne<{ id: number; sessions?: unknown[] }>({ collection, where: { id: { equals: id } } }))?.sessions ?? []) as unknown[]).length

test.describe('Separate admin and resident sessions in one browser', () => {
  test.describe.configure({ mode: 'serial', timeout: 180_000 })

  test.beforeAll(async () => {
    test.setTimeout(150_000)
    payload = await getPayload({ config })
  })

  test.afterAll(async () => {
    for (const id of made.residents) await payload.delete({ collection: 'residents', id }).catch(() => undefined)
    for (const id of made.users) await payload.delete({ collection: 'users', id }).catch(() => undefined)
  })

  test('1 & 4 — admin then resident sign in: two different cookies, both stay signed in at once', async ({ browser }) => {
    const p = await makePair('one')
    const context = await browser.newContext({ baseURL: base })
    const page = await context.newPage()
    const res = await signInBoth(context, p)
    // The resident's cookie is its own: HttpOnly, SameSite=Lax, Path=/, never `payload-token`.
    const setCookie = res.headers()['set-cookie'] ?? ''
    expect(setCookie).toMatch(/^nirna-resident-token=/)
    expect(setCookie).toMatch(/HttpOnly/i)
    expect(setCookie).toMatch(/SameSite=Lax/i)
    expect(setCookie).toMatch(/Path=\//i)
    expect(setCookie).not.toMatch(/payload-token/)
    // Next to it, the header's harmless "signed in" hint: readable by the page, no personal data.
    expect(setCookie).toMatch(/^nirna-resident=1;/m)
    const hint = (await context.cookies(base)).find((c) => c.name === 'nirna-resident')
    expect(hint).toMatchObject({ value: '1', httpOnly: false, sameSite: 'Lax', path: '/' })
    expect(await cookieNames(context)).toEqual(['nirna-resident', 'nirna-resident-token', 'payload-token'])
    expect(await adminSignedIn(page)).toBe(true)
    expect(await residentSignedIn(page)).toBe(true)
    expect(await adminSignedIn(page)).toBe(true)
    await context.close()
  })

  test('2 — the resident signs out (website button): the admin stays signed in', async ({ browser }) => {
    const p = await makePair('two')
    const context = await browser.newContext({ baseURL: base })
    const page = await context.newPage()
    await signInBoth(context, p)
    expect(await residentSignedIn(page)).toBe(true)
    // One click: the button is disabled while signing out (a second click never sends it again),
    // and the first visit to the sign-in page may take a while on the test server.
    await page.getByRole('button', { name: 'Sign out' }).click()
    await expect(page).toHaveURL(/\/en\/login/, { timeout: 60_000 })
    expect(await residentSignedIn(page)).toBe(false)
    expect(await rawSessions('residents', p.resident.id)).toBe(0)
    expect(await adminSignedIn(page)).toBe(true)
    await context.close()
  })

  test('3 — the admin signs out (admin panel): the resident stays signed in', async ({ browser }) => {
    const p = await makePair('three')
    const context = await browser.newContext({ baseURL: base })
    const page = await context.newPage()
    await signInBoth(context, p)
    expect(await adminSignedIn(page)).toBe(true)
    // The same sign-out call the admin panel makes (Payload's own /api/users/logout).
    const adminToken = (await (await context.request.post(`${base}/api/users/login`, { data: { email: p.admin.email, password: p.admin.password } })).json()).token
    const out = await context.request.post(`${base}/api/users/logout?allSessions=true`, { headers: { Authorization: `JWT ${adminToken}` } })
    expect(out.status()).toBe(200)
    expect(out.headers()['set-cookie'] ?? '').toMatch(/^payload-token=;/)
    expect(await cookieNames(context)).toEqual(['nirna-resident', 'nirna-resident-token'])
    expect(await adminSignedIn(page)).toBe(false)
    expect(await rawSessions('users', p.admin.id)).toBe(0)
    expect(await residentSignedIn(page)).toBe(true)
    await context.close()
  })

  test('5 & 6 — suspending one account ends only that account’s session', async ({ browser }) => {
    const p = await makePair('four')
    const context = await browser.newContext({ baseURL: base })
    const page = await context.newPage()
    await signInBoth(context, p)
    await payload.update({ collection: 'residents', id: p.resident.id, data: { accountStatus: 'suspended' } })
    expect(await residentSignedIn(page)).toBe(false)
    expect(await adminSignedIn(page)).toBe(true)
    await payload.update({ collection: 'residents', id: p.resident.id, data: { accountStatus: 'active' } })

    const q = await makePair('five')
    const context2 = await browser.newContext({ baseURL: base })
    const page2 = await context2.newPage()
    await signInBoth(context2, q)
    await payload.update({ collection: 'users', id: q.admin.id, data: { accountStatus: 'suspended' } })
    expect(await adminSignedIn(page2)).toBe(false)
    expect(await residentSignedIn(page2)).toBe(true)
    await context.close()
    await context2.close()
  })

  test('7 — password reset and "sign out everywhere" revoke only the intended account', async ({ browser }) => {
    const p = await makePair('six')
    const context = await browser.newContext({ baseURL: base })
    const page = await context.newPage()
    await signInBoth(context, p)
    // Resident password reset (from another device): the resident's sessions end, the admin's don't.
    const token = await payload.forgotPassword({ collection: 'residents', data: { email: p.resident.email }, disableEmail: true })
    await payload.resetPassword({ collection: 'residents', data: { token, password: `new-${p.resident.password}` }, overrideAccess: true })
    expect(await residentSignedIn(page)).toBe(false)
    expect(await adminSignedIn(page)).toBe(true)

    // "Sign out everywhere" on the admin account: the admin's sessions end, the resident's don't.
    const q = await makePair('seven')
    const context2 = await browser.newContext({ baseURL: base })
    const page2 = await context2.newPage()
    await signInBoth(context2, q)
    const { revokeSessions } = await import('../../src/auth/accountAdmin.js')
    await revokeSessions(payload, 'users', q.admin.id)
    expect(await adminSignedIn(page2)).toBe(false)
    expect(await residentSignedIn(page2)).toBe(true)
    // …and the other way round.
    await revokeSessions(payload, 'residents', q.resident.id)
    expect(await residentSignedIn(page2)).toBe(false)
    await context.close()
    await context2.close()
  })

  test('8 — expired or revoked sessions are refused by pages and the API', async ({ browser, request }) => {
    const p = await makePair('eight')
    const context = await browser.newContext({ baseURL: base })
    const page = await context.newPage()
    const res = await signInBoth(context, p)
    const residentToken = (await res.json()).token as string
    const adminLogin = await request.post(`${base}/api/users/login`, { data: { email: p.admin.email, password: p.admin.password } })
    const adminToken = (await adminLogin.json()).token as string
    const authed = (token: string) => ({ headers: { Authorization: `JWT ${token}` } })
    expect((await request.get(`${base}/api/residents/${p.resident.id}`, authed(residentToken))).status()).toBe(200)

    // An EXPIRED sign-in: the same resident session, but its token's own expiry (7 days in real
    // use) has passed. Payload checks this signature-protected time on every request.
    const claims = JSON.parse(Buffer.from(residentToken.split('.')[1]!, 'base64url').toString('utf8')) as Record<string, unknown>
    const { exp: _exp, iat: _iat, ...fields } = claims
    const { jwtSign } = await import('payload')
    const expired = (await jwtSign({ fieldsToSign: fields, secret: payload.secret, tokenExpiration: 1 })).token
    await new Promise((r) => setTimeout(r, 2100))
    await context.addCookies([{ name: 'nirna-resident-token', value: expired, url: base, httpOnly: true, sameSite: 'Lax' }])
    expect(await residentSignedIn(page)).toBe(false)
    expect((await request.get(`${base}/api/residents/${p.resident.id}`, authed(expired))).ok()).toBe(false)
    // …while the same session with a still-valid token works, and the admin was never affected.
    expect((await request.get(`${base}/api/residents/${p.resident.id}`, authed(residentToken))).status()).toBe(200)
    expect(await adminSignedIn(page)).toBe(true)

    // A REVOKED resident session (removed from the account) stops working at once, too.
    await payload.db.updateOne({ collection: 'residents', id: p.resident.id, data: { sessions: [] }, returning: false })
    expect((await request.get(`${base}/api/residents/${p.resident.id}`, authed(residentToken))).ok()).toBe(false)

    // Revoke the admin's sessions: the old admin token stops working on the API too.
    expect((await request.get(`${base}/api/users/${p.admin.id}`, authed(adminToken))).status()).toBe(200)
    await payload.db.updateOne({ collection: 'users', id: p.admin.id, data: { sessions: [] }, returning: false })
    expect((await request.get(`${base}/api/users/${p.admin.id}`, authed(adminToken))).ok()).toBe(false)
    expect(await adminSignedIn(page)).toBe(false)
    await context.close()
  })

  test('the resident REST sign-out clears only the resident cookie', async ({ browser }) => {
    const p = await makePair('nine')
    const context = await browser.newContext({ baseURL: base })
    const res = await signInBoth(context, p)
    const token = (await res.json()).token as string
    const out = await context.request.post(`${base}/api/residents/logout`, { headers: { Authorization: `JWT ${token}` } })
    expect(out.status()).toBe(200)
    const cleared = out.headers()['set-cookie'] ?? ''
    expect(cleared).toMatch(/^nirna-resident-token=;/)
    expect(cleared).toMatch(/^nirna-resident=;.*Max-Age=0/m)
    expect(cleared).not.toMatch(/payload-token/)
    expect(await cookieNames(context)).toEqual(['payload-token'])
    const page = await context.newPage()
    expect(await adminSignedIn(page)).toBe(true)
    await context.close()
  })
})
