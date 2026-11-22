import type { AccountMessage } from '@/utilities/accountForms'
import { startsLikeFormula } from '@/utilities/accountForms'

/**
 * Checks for what residents type into Resident Services forms (pure; the website's actions use
 * them for field-by-field messages, and the collection checks the same limits again on save).
 * Results are message codes; the words come from the CMS.
 */

/** Limits on how often (decision: per resident AND per network, like registration). */
export const RATE_LIMITS = {
  /** New submissions (all three services together) per resident per 24 hours. */
  perResidentPerDay: 5,
  /** New submissions from one network address per hour (any residents). */
  perNetworkPerHour: 10,
  /** New submissions on the whole site per hour (a ceiling against floods). */
  siteWidePerHour: 300,
  /** Answers with more information per resident per hour. */
  repliesPerResidentPerHour: 10,
} as const

/**
 * Plain text as typed: control characters removed (line breaks kept), at most two blank lines in
 * a row, spaces at the ends trimmed. Shown back as plain text, never as HTML.
 */
export const cleanText = (value: unknown) =>
  (typeof value === 'string' ? value : '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()

/** One line (titles, names): no line breaks, single spaces. */
export const cleanLine = (value: unknown) => cleanText(value).replace(/\s+/g, ' ')

export function checkText(value: string, limits: { min?: number; max: number }, required = true): AccountMessage | null {
  if (!value) return required ? 'required' : null
  if (limits.min && value.length < limits.min) return 'textTooShort'
  if (value.length > limits.max) return 'textTooLong'
  if (startsLikeFormula(value)) return 'textFormula'
  return null
}
