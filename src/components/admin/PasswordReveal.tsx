'use client'

import { type ReactNode, useEffect } from 'react'

/**
 * Show / hide buttons for every password box in Payload's own admin screens: sign-in, "set new
 * password" (invitations and resets), change password on an account, "Current password", and the
 * temporary password on "Add user". Payload has no built-in option for this and those boxes are
 * its own fixed fields, so this admin provider adds a small eye button beside each one instead of
 * replacing any Payload screen.
 *
 * - Hidden by default; the button only switches the box between hidden and shown text. Nothing
 *   about the value, its checks or how it is sent changes.
 * - A real <button type="button">: reachable with Tab, pressed with Enter or Space, never sends
 *   the form; it says what it will do ("Show password" / "Hide password") and reports its state
 *   with aria-pressed.
 * - Boxes that appear later (a modal, "Change password") are found by watching the page.
 * - Stays shown when the admin re-renders the form (React resets the type).
 */
const MARK = 'data-nirna-reveal'
const BUTTON_CLASS = 'nirna-reveal'
const SHOW = 'Show password'
const HIDE = 'Hide password'

const svg = (paths: string) =>
  `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`
const EYE = svg('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>')
const EYE_OFF = svg(
  '<path d="M3 3l18 18M10.6 5.1A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.2M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7a10.4 10.4 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
)

function render(button: HTMLButtonElement, shown: boolean) {
  button.setAttribute('aria-label', shown ? HIDE : SHOW)
  button.setAttribute('aria-pressed', String(shown))
  button.title = shown ? HIDE : SHOW
  button.innerHTML = shown ? EYE_OFF : EYE
}

function enhance(input: HTMLInputElement) {
  if (input.hasAttribute(MARK)) return
  input.setAttribute(MARK, '')
  const button = document.createElement('button')
  button.type = 'button'
  button.className = BUTTON_CLASS
  render(button, false)
  button.addEventListener('click', (event) => {
    event.preventDefault()
    const shown = input.dataset.nirnaShown !== 'true' // the remembered state; the type may have just been reset by a re-render
    input.type = shown ? 'text' : 'password'
    input.dataset.nirnaShown = String(shown)
    render(button, shown)
  })
  input.insertAdjacentElement('afterend', button)
}

function scan(root: ParentNode) {
  root.querySelectorAll<HTMLInputElement>('input[type="password"]').forEach(enhance)
  // A box the user chose to show stays shown after the admin re-renders it (React resets the type).
  root.querySelectorAll<HTMLInputElement>(`input[${MARK}][data-nirna-shown="true"]`).forEach((input) => {
    if (input.type !== 'password') return
    input.type = 'text'
    const button = input.nextElementSibling
    if (button instanceof HTMLButtonElement && button.classList.contains(BUTTON_CLASS)) render(button, true)
  })
  // A button whose box was replaced by the admin (re-rendered) is removed, never left behind.
  root.querySelectorAll<HTMLButtonElement>(`button.${BUTTON_CLASS}`).forEach((button) => {
    const box = button.previousElementSibling
    if (!(box instanceof HTMLInputElement) || !box.hasAttribute(MARK)) button.remove()
  })
}

export function PasswordReveal({ children }: { children?: ReactNode }) {
  useEffect(() => {
    scan(document)
    // At most once per frame, however many changes the admin makes at once.
    let queued = 0
    const observer = new MutationObserver(() => {
      if (queued) return
      queued = requestAnimationFrame(() => {
        queued = 0
        scan(document)
      })
    })
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['type'] })
    return () => {
      observer.disconnect()
      if (queued) cancelAnimationFrame(queued)
    }
  }, [])
  return <>{children}</>
}
