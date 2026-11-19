'use client'

import { useRowLabel } from '@payloadcms/ui'

import { ACTIONS, MODULES } from '@/access/permissions'

type Row = { module?: string; scope?: string } & Partial<Record<(typeof ACTIONS)[number], boolean>>

/** Heading of a permission row: "Events — View, Create (assigned records only)". */
export function PermissionRowLabel() {
  const { data, rowNumber } = useRowLabel<Row>()
  const moduleLabel = MODULES.find((m) => m.value === data?.module)?.label
  if (!moduleLabel) return <span>Module {String((rowNumber ?? 0) + 1).padStart(2, '0')}</span>
  const on = ACTIONS.filter((a) => data?.[a]).map((a) => a[0]!.toUpperCase() + a.slice(1))
  return (
    <span>
      {moduleLabel} — {on.length ? on.join(', ') : 'no permissions'}
      {data?.scope === 'assigned' ? ' (assigned records only)' : ''}
    </span>
  )
}
