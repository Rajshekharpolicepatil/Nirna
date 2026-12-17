'use client'

import { useEffect, useRef } from 'react'

import { ContactButtons } from './ContactButtons'
import { type CorrectionsTexts, SEEN_KEY, SHOWN_THIS_VISIT_KEY } from './contact'

/** Wait this long on the first page before sliding up, so it never jumps in while loading. */
const SHOW_DELAY_MS = 1000 // before the app popup (1.2 s), so that one waits

const seen = () => {
  try {
    return localStorage.getItem(SEEN_KEY) !== null
  } catch {
    return true // Storage blocked: don't risk showing it on every page.
  }
}

/**
 * "Help us keep the information correct": a panel that slides up from the bottom once, on a
 * visitor's first visit (the browser's own dialog: Escape, the back gesture or a tap outside close
 * it). Once closed it doesn't come back on that phone. Words: Site Settings › Corrections notice.
 */
export function CorrectionsPanel({ texts }: { texts: CorrectionsTexts }) {
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    if (!texts.heading || !texts.okButton || seen()) return
    const timer = window.setTimeout(() => {
      try {
        sessionStorage.setItem(SHOWN_THIS_VISIT_KEY, '1')
      } catch {
        // ignore
      }
      dialog.current?.showModal()
    }, SHOW_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [texts])

  const remember = () => {
    try {
      localStorage.setItem(SEEN_KEY, String(Date.now()))
    } catch {
      // Storage blocked: it may show again next visit.
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="corrections-heading"
      onClose={remember}
      onClick={(event) => {
        if (event.target === dialog.current) dialog.current?.close() // tap on the dimmed area
      }}
      className="corrections-sheet fixed inset-x-0 top-auto bottom-0 m-0 w-full max-w-none rounded-t-3xl bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/40 sm:inset-x-auto sm:bottom-6 sm:mx-auto sm:max-w-md sm:rounded-3xl"
    >
      <div className="px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <span
          aria-hidden
          className="mx-auto mb-4 block h-1 w-10 rounded-full bg-border sm:hidden"
        />
        <h2
          id="corrections-heading"
          className="font-heading text-xl leading-snug font-bold text-primary"
        >
          {texts.heading}
        </h2>
        {texts.message && (
          <p className="mt-2 text-sm leading-relaxed whitespace-pre-line text-ink-muted">
            {texts.message}
          </p>
        )}
        <div className="mt-4">
          <ContactButtons texts={texts} />
        </div>
        <button
          type="button"
          onClick={() => dialog.current?.close()}
          className="mt-3 flex h-12 w-full items-center justify-center rounded-full text-sm font-semibold text-primary hover:bg-primary-soft"
        >
          {texts.okButton}
        </button>
      </div>
    </dialog>
  )
}
