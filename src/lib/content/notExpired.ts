import type { Where } from 'payload'

/**
 * Public filter for content with an optional "Expires on" date and time (Village Updates, Events):
 * from that moment it is off the website — read on every request, so the chosen time is kept — and
 * the next daily run moves it to the Trash (lib/content/expiry.ts). Empty = never expires.
 */
export const notExpired = (now: Date = new Date()): Where => ({
  or: [{ expiresAt: { exists: false } }, { expiresAt: { greater_than: now.toISOString() } }],
})
