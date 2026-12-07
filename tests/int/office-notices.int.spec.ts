import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { runAccountMaintenance } from '@/lib/accounts/maintenance'
import type { User } from '@/payload-types'
import config from '@/payload.config'

/**
 * Office emails (EMAIL_NOTIFY_TO) from the daily account check: once per staff account and
 * expiry date, on top of the website reminders (LOCAL database; emails are captured, not sent).
 */
let payload: Payload
const run = `on${Date.now().toString(36)}`
let staff: User
const sent: { to: string[]; subject: string; html: string }[] = []

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  process.env.EMAIL_NOTIFY_TO = 'office@test.local'
  vi.spyOn(payload, 'sendEmail').mockImplementation(async (message) => {
    sent.push(message as never)
    return undefined as never
  })
  staff = await payload.create({
    collection: 'users',
    data: {
      email: `on-staff-${run}@test.local`,
      password: 'Mango-tree-office-Aa1',
      name: `Expiring ${run}`,
      role: 'staff',
      accountStatus: 'active',
      accessExpiresAt: new Date(Date.now() + 3 * 86_400_000).toISOString(),
      permissions: [{ module: 'events', viewScope: 'all', modifyScope: 'all', view: true }],
    } as never,
  })
})

afterAll(async () => {
  vi.restoreAllMocks()
  delete process.env.EMAIL_NOTIFY_TO
  await payload.delete({ collection: 'notifications', where: { dedupeKey: { like: `expiry:${staff.id}:` } } }).catch(() => undefined)
  await payload.delete({ collection: 'users', id: staff.id }).catch(() => undefined)
})

describe('Office emails from the daily account check', () => {
  it('access ending soon: one email to the office, not again on the next run', async () => {
    await runAccountMaintenance(payload, new Date())
    const mine = () => sent.filter((m) => m.subject.startsWith(`Staff access ends soon: Expiring ${run}`))
    expect(mine()).toHaveLength(1)
    expect(mine()[0]!.to).toEqual(['office@test.local'])
    expect(mine()[0]!.html).toContain(`/admin/collections/users/${staff.id}`)
    expect(mine()[0]!.html).toContain('Events')
    // The website reminders are still there.
    const reminders = await payload.count({ collection: 'notifications', where: { dedupeKey: { like: `expiry:${staff.id}:` } } })
    expect(reminders.totalDocs).toBeGreaterThan(0)
    await runAccountMaintenance(payload, new Date())
    expect(mine()).toHaveLength(1)
  })
})
