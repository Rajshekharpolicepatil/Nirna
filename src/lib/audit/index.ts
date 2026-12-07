import type { Payload, PayloadRequest } from 'payload'

import type { AuditAction, AuditModule } from '@/collections/AuditLog'

/**
 * The ONE way entries reach the audit trail. Records the real actor (never "acting as" anyone),
 * removes secrets, and keeps only the fields that changed.
 */

export type AuditEntry = {
  action: AuditAction
  module: AuditModule
  targetCollection?: string
  recordId?: number
  recordTitle?: string | null
  source?: number | null
  result?: string
  changes?: Record<string, { from: unknown; to: unknown }> | null
  details?: Record<string, unknown> | null
  ipHash?: string
  /** Override who is recorded (e.g. a resident acting through a server action). */
  actor?: { type: 'user' | 'resident' | 'system'; id?: number; label: string }
}

type Who = { actorType: 'user' | 'resident' | 'system'; actor?: number; actorResident?: number; actorLabel: string }

export function actorOf(req: Partial<PayloadRequest> | undefined): Who {
  const u = req?.user as { id?: number; name?: string; email?: string; collection?: string } | null | undefined
  if (!u?.id) return { actorType: 'system', actorLabel: 'System' }
  const label = u.name || u.email || `#${u.id}`
  return u.collection === 'residents'
    ? { actorType: 'resident', actorResident: u.id, actorLabel: `${label} (resident)` }
    : { actorType: 'user', actor: u.id, actorLabel: label }
}

/** Keys whose values must never be stored. */
const SECRET = /pass(word)?|token|hash|salt|secret|session|api[-_]?key|otp|registrationkey|ipaddress/i
/** Bookkeeping fields that are not worth recording as "changes". */
const NOISE = new Set(['updatedAt', 'createdAt', 'lastLoginAt', 'loginAttempts', 'lockUntil', 'invitationSentAt', 'sessions', 'id'])

export function redact(value: unknown, depth = 0): unknown {
  if (depth > 4) return '…'
  if (Array.isArray(value)) return value.slice(0, 20).map((v) => redact(v, depth + 1))
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, SECRET.test(k) ? '[removed]' : redact(v, depth + 1)]),
    )
  }
  if (typeof value === 'string' && value.length > 300) return `${value.slice(0, 300)}…`
  return value
}

const comparable = (v: unknown): string => {
  // Relationships may arrive as whole documents or as IDs: compare documents by ID. Array rows
  // (e.g. a permission row) also have an `id` but no timestamps: compare those field by field, so a
  // switch changed inside an existing row is noticed.
  const isDocument = (x: object) => 'id' in x && ('updatedAt' in x || 'createdAt' in x)
  const norm = (x: unknown): unknown => {
    if (Array.isArray(x)) return x.map(norm)
    if (!x || typeof x !== 'object') return x
    if (isDocument(x)) return (x as { id: unknown }).id
    // Sorted keys: the same values in a different order are not a change.
    return Object.fromEntries(
      Object.entries(x as Record<string, unknown>)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, val]) => [k, norm(val)]),
    )
  }
  return JSON.stringify(norm(v) ?? null)
}

/** Fields that differ between the previous and the new version (secrets removed). */
export function diff(
  previous: Record<string, unknown> | null | undefined,
  next: Record<string, unknown>,
  only?: readonly string[],
): Record<string, { from: unknown; to: unknown }> | null {
  const keys = (only ?? Object.keys(next)).filter((k) => !NOISE.has(k) && !k.startsWith('_') || k === '_status')
  const out: Record<string, { from: unknown; to: unknown }> = {}
  for (const k of keys) {
    if (!(k in next)) continue
    if (comparable(previous?.[k]) === comparable(next[k])) continue
    out[k] = SECRET.test(k) ? { from: '[removed]', to: '[removed]' } : { from: redact(previous?.[k] ?? null), to: redact(next[k] ?? null) }
  }
  return Object.keys(out).length ? out : null
}

/**
 * Write one entry. `sameTransaction`: keep it inside the request's database transaction — needed
 * when the entry links to a row that this request is changing (an account editing itself, a
 * sign-in). Otherwise it is written separately, so a failed audit write can never undo the
 * person's change (Payload rolls back the whole transaction when a create fails).
 */
export async function writeAudit(
  payload: Payload,
  req: Partial<PayloadRequest> | undefined,
  entry: AuditEntry,
  { sameTransaction = false } = {},
): Promise<void> {
  const who: Who = entry.actor
    ? {
        actorType: entry.actor.type,
        ...(entry.actor.type === 'user' && entry.actor.id ? { actor: entry.actor.id } : {}),
        ...(entry.actor.type === 'resident' && entry.actor.id ? { actorResident: entry.actor.id } : {}),
        actorLabel: entry.actor.label,
      }
    : actorOf(req)
  try {
    await payload.create({
      collection: 'audit-log',
      data: {
        ...who,
        action: entry.action,
        module: entry.module,
        targetCollection: entry.targetCollection,
        recordId: entry.recordId,
        recordTitle: entry.recordTitle?.slice(0, 200),
        source: entry.source ?? undefined,
        result: entry.result?.slice(0, 500),
        changes: entry.changes ? (redact(entry.changes) as Record<string, unknown>) : undefined,
        details: entry.details ? (redact(entry.details) as Record<string, unknown>) : undefined,
        ipHash: entry.ipHash,
      },
      overrideAccess: true,
      ...(sameTransaction && req ? { req } : {}),
    })
  } catch (err) {
    payload.logger.warn({ err }, 'Audit entry could not be written')
  }
}
