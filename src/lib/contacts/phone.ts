/**
 * Phone numbers for the Important phone numbers page. Staff type numbers the normal way
 * ("98765 43210", "08352-123456", "112"); they are stored in one form so the call button works on
 * every phone:
 * - a mobile as "+91" and its 10 digits ("+919876543210");
 * - a landline with its 0, the way it is dialled inside India ("08352123456"). Without the 0 a
 *   landline like 08352 123456 would look exactly like a mobile number starting with 8;
 * - a short helpline code (100, 108, 1098, 1912…) as it is.
 */

/** The stored form, or null when the number can't be right. */
export function normalizePhone(raw: string | null | undefined): string | null {
  const value = (raw ?? '').trim()
  if (!value) return null
  const plus = value.startsWith('+')
  let digits = value.replace(/\D/g, '')
  if (plus) {
    if (!digits.startsWith('91') || digits.length !== 12) return null
    digits = digits.slice(2)
  } else if (digits.length >= 3 && digits.length <= 5) {
    return digits // helpline short code
  } else if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2)
  } else if (digits.length === 13 && digits.startsWith('091')) {
    digits = digits.slice(3)
  } else if (digits.length === 11 && digits.startsWith('0')) {
    return digits // landline with its 0
  } else if (digits.length !== 10) {
    return null
  }
  // Ten digits left: mobiles start with 6–9; anything else is a landline typed without its 0.
  if (digits.startsWith('0')) return null
  return /^[6-9]/.test(digits) ? `+91${digits}` : `0${digits}`
}

/** A mobile number (the only kind that can have WhatsApp). */
export const isMobile = (stored: string | null | undefined) => /^\+91[6-9]\d{9}$/.test(stored ?? '')

/**
 * How a stored number is shown: a mobile as "98765 43210"; a landline as stored, with its 0
 * ("08352123456": area codes differ in length, so no space is guessed); a short code as it is.
 */
export function displayPhone(stored: string | null | undefined): string {
  const s = stored ?? ''
  return isMobile(s) ? `${s.slice(3, 8)} ${s.slice(8)}` : s
}

/** The link that opens the phone's dialler with the number filled in. */
export const telHref = (stored: string) => `tel:${stored}`
