import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { User } from '@/payload-types'
import config from '@/payload.config'

/**
 * Users, roles and account status (News stage 1). Every check goes through access control
 * (`overrideAccess: false` with a real user), as a REST/GraphQL request would.
 * Runs against the LOCAL Docker database only.
 */
let payload: Payload
const run = `u${Date.now().toString(36)}`
const created: number[] = []
let adminA: User
let adminB: User
let reporter: User

const asUser = (user: User | null) => ({ overrideAccess: false, user })
const reload = (id: number) => payload.findByID({ collection: 'users', id, depth: 0 })

async function makeUser(data: Partial<User> & { role: User['role'] }) {
  const user = await payload.create({
    collection: 'users',
    data: {
      email: `${data.role}-${created.length}-${run}@test.local`,
      password: `Mango-tree-${created.length}-Aa!`,
      name: `${data.role} ${run}`,
      accountStatus: 'active',
      ...data,
    },
  })
  created.push(user.id)
  return user
}

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  adminA = await makeUser({ role: 'super-admin' })
  adminB = await makeUser({ role: 'super-admin' })
  reporter = await makeUser({ role: 'reporter', coverageLocation: 'nirna' })
})

afterAll(async () => {
  // Deactivate first so the "last active Super Admin" guard never blocks test cleanup.
  for (const id of created) {
    await payload.update({ collection: 'users', id, data: { accountStatus: 'deactivated' } }).catch(() => undefined)
  }
  for (const id of created.reverse()) {
    await payload.delete({ collection: 'users', id }).catch(() => undefined)
  }
})

describe('Reporter accounts', () => {
  it('a Super Admin can create a reporter with a coverage location', async () => {
    const r = await payload.create({
      collection: 'users',
      data: {
        email: `new-reporter-${run}@test.local`,
        password: `Mango-tree-N-Aa!`,
        name: 'New Reporter',
        role: 'reporter',
        accountStatus: 'active',
        coverageLocation: 'bidar',
      },
      ...asUser(adminA),
    })
    created.push(r.id)
    expect(r.role).toBe('reporter')
    expect(r.coverageLocation).toBe('bidar')
  })

  it('a reporter needs a coverage location', async () => {
    await expect(
      payload.create({
        collection: 'users',
        data: {
          email: `no-coverage-${run}@test.local`,
          password: `Mango-tree-C-Aa!`,
          name: 'No coverage',
          role: 'reporter',
          accountStatus: 'active',
        },
        ...asUser(adminA),
      }),
    ).rejects.toThrow()
  })

  it('a reporter cannot create users', async () => {
    await expect(
      payload.create({
        collection: 'users',
        data: {
          email: `by-reporter-${run}@test.local`,
          password: `Mango-tree-X-Aa!`,
          name: 'X',
          role: 'reporter',
          accountStatus: 'active',
          coverageLocation: 'all',
        },
        ...asUser(reporter),
      }),
    ).rejects.toThrow()
  })

  it('a reporter cannot change their own role, status or coverage', async () => {
    await payload.update({
      collection: 'users',
      id: reporter.id,
      data: { role: 'super-admin', accountStatus: 'deactivated', coverageLocation: 'all', name: 'Renamed' },
      ...asUser(reporter),
    })
    const after = await reload(reporter.id)
    expect(after.role).toBe('reporter')
    expect(after.accountStatus).toBe('active')
    expect(after.coverageLocation).toBe('nirna')
    // Their own name is theirs to change.
    expect(after.name).toBe('Renamed')
  })

  it("a reporter can read only their own account, and cannot edit or delete others'", async () => {
    const list = await payload.find({ collection: 'users', ...asUser(reporter) })
    expect(list.docs.map((u) => u.id)).toEqual([reporter.id])
    await expect(
      payload.update({ collection: 'users', id: adminA.id, data: { name: 'x' }, ...asUser(reporter) }),
    ).rejects.toThrow()
    await expect(payload.delete({ collection: 'users', id: adminA.id, ...asUser(reporter) })).rejects.toThrow()
  })

  it('active reporters and Super Admins may open the admin panel; residents and inactive accounts may not', async () => {
    const access = payload.collections.users.config.access.admin!
    const can = async (u: Partial<User>) => access({ req: { user: u } as never })
    expect(await can(reporter)).toBe(true)
    expect(await can(adminA)).toBe(true)
    expect(await can({ ...reporter, accountStatus: 'deactivated' })).toBe(false)
    expect(await can({ collection: 'residents', accountStatus: 'active' } as never)).toBe(false)
    expect(await can({ ...reporter, accountStatus: 'suspended' })).toBe(false)
    expect(await can({ ...reporter, accessExpiresAt: new Date(Date.now() - 1000).toISOString() })).toBe(false)
  })

  it('in the admin, reporters see only News and the Media Library', async () => {
    const hiddenFor = (slug: string, u: Partial<User>) => {
      const hidden = payload.collections[slug as 'pages'].config.admin.hidden
      return typeof hidden === 'function' ? hidden({ user: u as never }) : Boolean(hidden)
    }
    for (const slug of ['pages', 'places', 'users', 'audit-log', 'content-submissions']) {
      expect(hiddenFor(slug, reporter), slug).toBe(true)
      expect(hiddenFor(slug, adminA), slug).toBe(false)
    }
    // December 2026: outside news is switched off, so its screens are hidden for everyone.
    for (const slug of ['news-sources', 'news-sync-logs']) expect(hiddenFor(slug, adminA), slug).toBe(true)
    for (const slug of ['news', 'media']) expect(hiddenFor(slug, reporter), slug).toBe(false)
  })
})

describe('Account status', () => {
  it('a Super Admin can deactivate a reporter, who then cannot sign in or read anything', async () => {
    const r = await makeUser({ role: 'reporter', coverageLocation: 'india' })
    const password = `Mango-tree-${created.length - 1}-Aa!`
    await payload.update({ collection: 'users', id: r.id, data: { accountStatus: 'deactivated' }, ...asUser(adminA) })
    const inactive = await reload(r.id)
    expect(inactive.accountStatus).toBe('deactivated')
    await expect(payload.login({ collection: 'users', data: { email: r.email, password } })).rejects.toThrow(
      /cannot sign in/i,
    )
    // Even with an old, still-valid sign-in token: no access.
    await expect(payload.find({ collection: 'users', ...asUser(inactive) })).rejects.toThrow()
  })

  it('an inactive Super Admin loses all admin rights', async () => {
    const a = await makeUser({ role: 'super-admin' })
    await payload.update({ collection: 'users', id: a.id, data: { accountStatus: 'deactivated' }, ...asUser(adminA) })
    const inactive = await reload(a.id)
    await expect(
      payload.update({ collection: 'users', id: reporter.id, data: { name: 'x' }, ...asUser(inactive) }),
    ).rejects.toThrow()
  })
})

describe('Super Admin safeguards', () => {
  it('a Super Admin cannot demote or deactivate themself', async () => {
    await expect(
      payload.update({ collection: 'users', id: adminA.id, data: { role: 'reporter' }, ...asUser(adminA) }),
    ).rejects.toThrow(/own/i)
    await expect(
      payload.update({ collection: 'users', id: adminA.id, data: { accountStatus: 'deactivated' }, ...asUser(adminA) }),
    ).rejects.toThrow(/own/i)
    expect((await reload(adminA.id)).role).toBe('super-admin')
  })

  it('a Super Admin cannot delete their own account', async () => {
    await expect(payload.delete({ collection: 'users', id: adminA.id, ...asUser(adminA) })).rejects.toThrow(/own/i)
  })

  it('another Super Admin can be demoted while one active Super Admin remains', async () => {
    const extra = await makeUser({ role: 'super-admin' })
    const updated = await payload.update({
      collection: 'users',
      id: extra.id,
      data: { role: 'reporter', coverageLocation: 'all' },
      ...asUser(adminB),
    })
    expect(updated.role).toBe('reporter')
  })
})
