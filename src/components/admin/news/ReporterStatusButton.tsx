'use client'

import { setReporterStatus } from '@/actions/newsAdmin'

import { ConfirmAction } from './ConfirmAction'

export function ReporterStatusButton({ id, name, active }: { id: number; name: string; active: boolean }) {
  return active ? (
    <ConfirmAction
      label="Deactivate"
      variant="danger"
      run={() => setReporterStatus(id, 'inactive')}
      confirm={{
        title: 'Deactivate this reporter?',
        text: `${name} will be signed out on their next action and cannot sign in again until reactivated. Their articles stay as they are.`,
        action: 'Deactivate',
      }}
    />
  ) : (
    <ConfirmAction label="Activate" variant="primary" run={() => setReporterStatus(id, 'active')} />
  )
}
