'use client'

import type { ReactNode } from 'react'
import { useFormStatus } from 'react-dom'

/**
 * A form's submit button that is disabled while the form is being sent, so a slow connection
 * never leads to a second click sending it again.
 */
export function PendingButton({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending || undefined}
      className={`${className} disabled:cursor-wait disabled:opacity-60`}
    >
      {children}
    </button>
  )
}
