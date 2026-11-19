'use client'

import { useSyncExternalStore } from 'react'

import { RESIDENT_HINT_COOKIE, RESIDENT_SUMMARY_PATH } from '@/auth/residentHint'

/**
 * "Is a resident signed in on this browser, and how many notices are unread?" for the header and
 * the phone menu. Public pages are the same for everybody, so this is worked out in the browser:
 * the harmless hint cookie first (no flicker, no request for visitors), then — only when it is
 * there — one small request to the server, which has the final word.
 */
export type ResidentStatus = { signedIn: boolean; unread: number }

const SIGNED_OUT: ResidentStatus = { signedIn: false, unread: 0 }
let status: ResidentStatus = SIGNED_OUT
const listeners = new Set<() => void>()

const set = (next: ResidentStatus) => {
  if (next.signedIn === status.signedIn && next.unread === status.unread) return
  status = next
  for (const listener of listeners) listener()
}

const hinted = () => document.cookie.split(/;\s*/).includes(`${RESIDENT_HINT_COOKIE}=1`)

/** The sign-in ended on the server (expired, signed out elsewhere): forget the hint too. */
const dropHint = () => {
  const secure = window.location.protocol === 'https:' ? '; Secure' : ''
  document.cookie = `${RESIDENT_HINT_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax${secure}`
}

let checking = false

/** Re-reads the hint and, while signed in, asks the server for the unread count (one request at a time). */
export function refreshResidentStatus() {
  if (!hinted()) return set(SIGNED_OUT)
  if (!status.signedIn) set({ signedIn: true, unread: 0 })
  if (checking) return
  checking = true
  fetch(RESIDENT_SUMMARY_PATH, { credentials: 'same-origin', cache: 'no-store' })
    .then((response) =>
      response.ok ? (response.json() as Promise<{ signedIn?: boolean; unread?: number }>) : null,
    )
    .then((summary) => {
      if (!summary) return
      if (!summary.signedIn) {
        dropHint()
        set(SIGNED_OUT)
      } else set({ signedIn: true, unread: Math.max(0, Number(summary.unread) || 0) })
    })
    .catch(() => undefined)
    .finally(() => {
      checking = false
    })
}

/** The account pages know the exact count; they keep the header in step after "Mark as read". */
export function setResidentUnread(unread: number) {
  set({ signedIn: true, unread })
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const useResidentStatus = () =>
  useSyncExternalStore(
    subscribe,
    () => status,
    () => SIGNED_OUT,
  )
