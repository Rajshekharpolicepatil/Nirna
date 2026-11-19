import type { Payload } from 'payload'

import { MODULES } from '@/access/permissions'
import { accessExpiringNotice, notifyOffice } from '@/email/officeNotices'
import type { User } from '@/payload-types'

/** Super Admin is reminded this many days before a staff account expires. */
export const EXPIRY_REMINDER_DAYS = 7
const DAY = 24 * 60 * 60 * 1000

export type MaintenanceResult = { expired: number; reminders: number; auditRemoved: number }

/** Audit entries are kept this long (set AUDIT_RETENTION_DAYS to follow the retention policy). */
export const auditRetentionDays = () => {
  const days = Number(process.env.AUDIT_RETENTION_DAYS)
  return Number.isFinite(days) && days >= 30 ? Math.floor(days) : 3 * 365
}

/**
 * Daily account check (runs with the existing 6:00 AM schedule — no extra job):
 * 1. Accounts whose access-expiry time has passed get the status "Expired". (Access already
 *    stopped at that moment — every request checks the date; this only makes it visible.)
 * 2. Every active Super Admin gets ONE website notification per staff account expiring in the next
 *    7 days, with the name, date, modules and a link. Staff are not reminded (requirements §4.5).
 * 3. Audit entries older than the retention period (default 3 years) are deleted.
 * Safe to run twice: the reminder has a unique key per account and expiry date.
 */
export async function runAccountMaintenance(payload: Payload, now = new Date()): Promise<MaintenanceResult> {
  const nowIso = now.toISOString()
  const SYSTEM = { overrideAccess: true, depth: 0 } as const

  const due = await payload.find({
    collection: 'users',
    where: {
      and: [{ accessExpiresAt: { less_than_equal: nowIso } }, { accountStatus: { in: ['active', 'invited'] } }],
    },
    limit: 500,
    pagination: false,
    ...SYSTEM,
  })
  for (const user of due.docs) {
    await payload.update({
      collection: 'users',
      id: user.id,
      data: { accountStatus: 'expired', statusChange: { reason: 'Access expiry date reached.' } },
      ...SYSTEM,
    })
  }

  const soon = await payload.find({
    collection: 'users',
    where: {
      and: [
        { accessExpiresAt: { greater_than: nowIso } },
        { accessExpiresAt: { less_than_equal: new Date(now.getTime() + EXPIRY_REMINDER_DAYS * DAY).toISOString() } },
        { accountStatus: { in: ['active', 'invited'] } },
      ],
    },
    limit: 500,
    pagination: false,
    ...SYSTEM,
  })
  let reminders = 0
  if (soon.docs.length) {
    const admins = await payload.find({
      collection: 'users',
      where: { and: [{ role: { equals: 'super-admin' } }, { accountStatus: { equals: 'active' } }] },
      limit: 50,
      pagination: false,
      ...SYSTEM,
    })
    for (const user of soon.docs as User[]) {
      const date = new Date(user.accessExpiresAt!).toLocaleString('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: 'Asia/Kolkata',
      })
      const modules =
        (user.permissions ?? [])
          .map((g) => MODULES.find((m) => m.value === g.module)?.label)
          .filter(Boolean)
          .join(', ') || 'none'
      let newlyReminded = false
      for (const admin of admins.docs) {
        try {
          await payload.create({
            collection: 'notifications',
            data: {
              title: `Staff access ends soon: ${user.name}`,
              message: `${user.name} (${user.email}) loses access on ${date} (India time).\nModules: ${modules}.\nExtend or remove the expiry date on their account if needed.`,
              category: 'account',
              language: 'en',
              link: `/admin/collections/users/${user.id}`,
              recipientUser: admin.id,
              dedupeKey: `expiry:${user.id}:${user.accessExpiresAt}:${admin.id}`,
            },
            ...SYSTEM,
          })
          reminders++
          newlyReminded = true
        } catch (err) {
          // Already reminded about this account and date: fine. Anything else is reported.
          if (!/unique|duplicate|dedupe/i.test(String((err as Error)?.message) + JSON.stringify((err as { data?: unknown })?.data ?? ''))) {
            throw err
          }
        }
      }
      // The office email, once per account and expiry date (like the website reminders).
      if (newlyReminded) {
        await notifyOffice(payload, accessExpiringNotice({ id: user.id, name: user.name ?? user.email, date, modules }))
      }
    }
  }
  // 3. Audit retention: entries older than the retention period are removed.
  const cutoff = new Date(now.getTime() - auditRetentionDays() * DAY).toISOString()
  const removed = await payload.delete({
    collection: 'audit-log',
    where: { createdAt: { less_than: cutoff } },
    overrideAccess: true,
    depth: 0,
  })
  return { expired: due.docs.length, reminders, auditRemoved: removed.docs.length }
}
