'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'

import type { ActionResult } from '@/actions/newsAdmin'

/**
 * A button that runs a Super Admin server action, optionally after a confirmation dialog,
 * then shows the result and refreshes the screen (counts and lists come from the server).
 */
export function ConfirmAction({
  label,
  run,
  variant = 'ghost',
  confirm,
}: {
  label: string
  run: () => Promise<ActionResult>
  variant?: 'ghost' | 'danger' | 'primary'
  /** When set, ask first. */
  confirm?: { title: string; text: string; action: string }
}) {
  const [open, setOpen] = useState(false)
  const [message, setMessage] = useState<ActionResult | null>(null)
  const [pending, startTransition] = useTransition()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const router = useRouter()

  useEffect(() => {
    const d = dialogRef.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  const go = () =>
    startTransition(async () => {
      const result = await run()
      setOpen(false)
      setMessage(result)
      if (result.ok) router.refresh()
    })

  return (
    <>
      <button
        type="button"
        className={`nrd-btn nrd-btn--${variant} nrd-btn--sm`}
        disabled={pending}
        onClick={() => (confirm ? setOpen(true) : go())}
      >
        {pending ? '…' : label}
      </button>
      {message && !message.ok && (
        <span role="alert" className="nnm-inline-error">
          {message.message}
        </span>
      )}
      {confirm && (
        <dialog ref={dialogRef} className="nrd-dialog" aria-label={confirm.title} onClose={() => setOpen(false)}>
          <h2>{confirm.title}</h2>
          <p>{confirm.text}</p>
          <div className="nrd-dialog__actions">
            <button type="button" className="nrd-btn nrd-btn--ghost" onClick={() => setOpen(false)} autoFocus>
              Cancel
            </button>
            <button type="button" className={`nrd-btn nrd-btn--${variant}`} onClick={go} disabled={pending}>
              {pending ? 'Working…' : confirm.action}
            </button>
          </div>
        </dialog>
      )}
    </>
  )
}
