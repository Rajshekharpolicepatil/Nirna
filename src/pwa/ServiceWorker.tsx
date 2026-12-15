'use client'

import { useEffect, useRef, useState } from 'react'

/** Look for a new version at most this often while the site stays open (e.g. the installed app). */
const UPDATE_CHECK_MS = 60 * 60 * 1000

/**
 * Registers the service worker (public/sw.js) in production, after the page has loaded so it
 * never slows the first paint. When a new version is waiting, shows a small "Update" message;
 * tapping it switches to the new version and reloads once; × just hides the message.
 *
 * Off switch: `NEXT_PUBLIC_DISABLE_SW=true` (and a redeploy) removes the worker from every
 * visitor's browser on their next visit.
 */
export function ServiceWorker({
  updateText,
  updateButton,
  closeLabel,
}: {
  updateText: string
  updateButton: string
  closeLabel: string
}) {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null)
  const [hidden, setHidden] = useState(false)
  const reloading = useRef(false)

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return
    const sw = navigator.serviceWorker

    if (process.env.NEXT_PUBLIC_DISABLE_SW === 'true') {
      void sw.getRegistrations().then((registrations) => registrations.forEach((r) => void r.unregister()))
      return
    }

    let registration: ServiceWorkerRegistration | undefined
    let lastCheck = Date.now()

    // A new worker counts as an update only when an older one controls this page.
    const watch = (reg: ServiceWorkerRegistration) => {
      if (reg.waiting && sw.controller) setWaiting(reg.waiting)
      reg.addEventListener('updatefound', () => {
        const next = reg.installing
        next?.addEventListener('statechange', () => {
          if (next.state === 'installed' && sw.controller) setWaiting(next)
        })
      })
    }

    const register = () => {
      sw.register('/sw.js', { scope: '/' })
        .then((reg) => {
          registration = reg
          watch(reg)
        })
        .catch((error) => console.warn('[pwa] service worker registration failed', error))
    }

    // Only the visitor's "Update" reloads the page (the very first install also changes the
    // controller, and must not reload).
    const onControllerChange = () => {
      if (!reloading.current) return
      reloading.current = false
      window.location.reload()
    }
    const onVisible = () => {
      if (document.visibilityState !== 'visible' || !registration) return
      if (Date.now() - lastCheck < UPDATE_CHECK_MS) return
      lastCheck = Date.now()
      void registration.update().catch(() => undefined)
    }

    sw.addEventListener('controllerchange', onControllerChange)
    document.addEventListener('visibilitychange', onVisible)
    if (document.readyState === 'complete') register()
    else window.addEventListener('load', register, { once: true })
    return () => {
      sw.removeEventListener('controllerchange', onControllerChange)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('load', register)
    }
  }, [])

  // Closing only hides the message: the new version starts on the next visit anyway.
  if (!waiting || hidden || !updateText || !updateButton) return null

  const update = () => {
    reloading.current = true
    waiting.postMessage({ type: 'SKIP_WAITING' })
  }

  return (
    <div
      role="status"
      className="pwa-slide-in fixed inset-x-3 top-[calc(env(safe-area-inset-top)+0.75rem)] z-50 mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-primary px-4 py-3 text-sm text-primary-foreground shadow-xl"
    >
      <p className="min-w-0 flex-1">{updateText}</p>
      <button
        type="button"
        onClick={update}
        className="min-h-9 shrink-0 rounded-full bg-accent px-4 font-semibold text-accent-foreground hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        {updateButton}
      </button>
      {closeLabel && (
        <button
          type="button"
          onClick={() => setHidden(true)}
          aria-label={closeLabel}
          className="-mr-1 flex size-8 shrink-0 items-center justify-center rounded-full hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white"
        >
          <svg aria-hidden viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      )}
    </div>
  )
}
