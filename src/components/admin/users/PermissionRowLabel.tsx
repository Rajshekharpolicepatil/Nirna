'use client'

import { useRowLabel } from '@payloadcms/ui'

import { ACTIONS, MODULES, SCOPES } from '@/access/permissions'

type Row = { module?: string; viewScope?: string; modifyScope?: string; selectedRecords?: unknown[] } & Partial<
  Record<(typeof ACTIONS)[number], boolean>
>

const scope = (value?: string) => SCOPES.find((s) => s.value === value)?.label.toLowerCase()

/** Heading of a permission row: "Events — View, Create (sees all records, changes selected records)". */
export function PermissionRowLabel() {
  const { data, rowNumber } = useRowLabel<Row>()
  const moduleLabel = MODULES.find((m) => m.value === data?.module)?.label
  if (!moduleLabel) return <span>Module {String((rowNumber ?? 0) + 1).padStart(2, '0')}</span>
  const on = ACTIONS.filter((a) => data?.[a]).map((a) => a[0]!.toUpperCase() + a.slice(1))
  const view = data?.viewScope ?? 'all'
  const modify = data?.modifyScope ?? view
  const records =
    view === 'all' && modify === 'all'
      ? ''
      : view === modify
        ? ` (${scope(view)})`
        : ` (sees ${scope(view)}, changes ${scope(modify)})`
  return (
    <span>
      {moduleLabel} — {on.length ? on.join(', ') : 'no permissions'}
      {records}
    </span>
  )
}
