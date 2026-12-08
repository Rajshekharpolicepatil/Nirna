import { HONEYPOT_FIELD, LIMITS } from './suggestion'

/**
 * Checks for the public account forms (pure, unit-tested). The SAME rules run in the browser
 * (instant messages under each field) and on the server (the check that counts). Results are
 * message CODES; the words come from the CMS ("Account Texts → Messages"), in Kannada and English.
 */
export const PASSWORD_MIN = 8
export const PASSWORD_MAX = 128
export const NAME_MAX = 120
export const WARD_MAX = 60
export const EMAIL_MAX = 254

export type AccountMessage =
  // Not messages: the password eye button's labels, carried with the form's words.
  | 'showPassword'
  | 'hidePassword'
  | 'invalid'
  | 'required'
  | 'nameInvalid'
  | 'emailInvalid'
  | 'mobileInvalid'
  | 'passwordTooShort'
  | 'passwordCommon'
  | 'passwordMismatch'
  | 'loginFailed'
  | 'notVerified'
  | 'locked'
  | 'blocked'
  | 'rateLimited'
  | 'retry'
  | 'error'
  | 'invalidLink'
  | 'wrongPassword'
  | 'saved'
  | 'emailSent'
  | 'passwordChanged'
  // Resident Services (Phase 2); wording in the Resident Services Texts global.
  | 'textTooShort'
  | 'textTooLong'
  | 'textFormula'
  | 'categoryInvalid'
  | 'notAllowed'
  | 'submissionSent'
  | 'infoSent'
  | 'withdrawn'
  | 'rated'
  | 'reopened'

/** Fields the account forms check. */
export type FieldName =
  | 'name'
  | 'lastName'
  | 'email'
  | 'mobile'
  | 'ward'
  | 'password'
  | 'confirmPassword'
  | 'currentPassword'
  // Resident Services forms
  | 'category'
  | 'title'
  | 'description'
  | 'message'
  | 'reason'
  | 'projectName'
  | 'projectPlace'
  | 'issueType'
  | 'rating'
  | 'outcome'
  | 'ratingComment'
export type FieldErrors = Partial<Record<FieldName, AccountMessage>>

export type AccountFormState =
  | { status: 'idle' }
  | { status: 'ok'; message?: AccountMessage; detail?: string }
  | { status: 'error'; message: AccountMessage; fields?: FieldErrors }

/** Control characters removed, runs of spaces made single, ends trimmed. */
export const tidyText = (value: string) =>
  value.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim()

// --- One field at a time (browser and server) ----------------------------------------------------

/** Letters of any script (Kannada, English…) with spaces, dots, apostrophes and hyphens. */
const NAME_RE = /^[\p{L}\p{M}][\p{L}\p{M} .'’-]*$/u

export function checkName(value: string): AccountMessage | null {
  const name = tidyText(value)
  if (!name) return 'required'
  const letters = name.match(/\p{L}/gu)?.length ?? 0
  return name.length <= NAME_MAX && letters >= 2 && NAME_RE.test(name) ? null : 'nameInvalid'
}

/** Last name: the same letters as a first name, but one letter is enough (an initial such as "K"). */
export function checkLastName(value: string): AccountMessage | null {
  const name = tidyText(value)
  if (!name) return 'required'
  return name.length <= NAME_MAX && NAME_RE.test(name) ? null : 'nameInvalid'
}

/** name@domain.tld — the usual characters, no spaces, no doubled or edge dots. */
const EMAIL_RE =
  /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,}$/

export function checkEmail(value: string): AccountMessage | null {
  const email = tidyText(value)
  if (!email) return 'required'
  return email.length <= EMAIL_MAX && EMAIL_RE.test(email) ? null : 'emailInvalid'
}

/**
 * Indian mobile numbers: 10 digits starting with 6–9, written with or without +91 / 91 / 0 and
 * with spaces or dashes. Stored as +91XXXXXXXXXX. Empty → '' (the field is optional); not a
 * mobile number → null.
 */
export function normaliseMobile(value: string): string | null {
  const digits = value.replace(/[\s().-]/g, '')
  if (!digits) return ''
  const match = /^(?:\+?91|0)?([6-9]\d{9})$/.exec(digits)
  return match ? `+91${match[1]}` : null
}

export const checkMobile = (value: string): AccountMessage | null =>
  normaliseMobile(value) === null ? 'mobileInvalid' : null

/** A mobile number that must be given (resident sign-up and details). */
export const checkRequiredMobile = (value: string): AccountMessage | null =>
  normaliseMobile(value) ? null : checkMobile(value) ?? 'required'

/**
 * Would a spreadsheet read this as a formula? (= + - @, or a tab / line break before one.) Refused in
 * names and wards everywhere; exports also neutralise such cells (auth/accountExport.ts).
 */
export const startsLikeFormula = (value: string) => /^[\s]*[=+\-@]/.test(value) || /^[\t\r]/.test(value)

/** A ward name: short, and not starting with a spreadsheet formula character (= + - @). */
export const checkWard = (value: string): AccountMessage | null => {
  const ward = tidyText(value)
  return ward.length > WARD_MAX || startsLikeFormula(ward) ? 'invalid' : null
}

/** Passwords people pick most often (lower case), including local favourites. */
const COMMON_PASSWORDS = new Set([
  'password', 'password1', 'password12', 'password123', 'password@123', 'passw0rd', 'p@ssw0rd', 'p@ssword',
  '12345678', '123456789', '1234567890', '87654321', '11111111', '00000000', '12341234', '11223344',
  'qwerty12', 'qwerty123', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm1', '1q2w3e4r', '1qaz2wsx', 'qazwsx123',
  'abc12345', 'abcd1234', 'abcd@1234', 'abc@1234', 'aa123456', 'iloveyou', 'iloveyou1', 'welcome1',
  'welcome123', 'welcome@123', 'admin123', 'admin@123', 'administrator', 'letmein1', 'trustno1',
  'sunshine', 'princess', 'football', 'baseball', 'superman', 'whatever', 'computer', 'internet',
  'cricket1', 'cricket123', 'india123', 'india@123', 'bharat123', 'jaihind1', 'jaihind123',
  'omsairam', 'omsairam1', 'krishna1', 'krishna123', 'ganesh123', 'hanuman1', 'mahadev1',
  'nirna123', 'nirna@123', 'bidar123', 'bidar@123', 'karnataka', 'karnataka1', 'kannada1',
  'bengaluru', 'bangalore', 'samsung1', 'iphone123', 'monkey123', 'dragon123', 'secret123',
])

const SEQUENCES = ['0123456789', 'abcdefghijklmnopqrstuvwxyz', 'qwertyuiopasdfghjklzxcvbnm']

/** One character repeated, or a run along the keyboard / alphabet / digits (either way round). */
const isSimplePattern = (lower: string) =>
  /^(.)\1+$/.test(lower) ||
  SEQUENCES.some((s) => s.includes(lower) || [...s].reverse().join('').includes(lower))

/** Contains the person's own email name or a word of their name (4 letters or more). */
const containsIdentity = (lower: string, context: { email?: string; name?: string }) => {
  const parts = [
    context.email?.split('@')[0],
    ...(context.name ?? '').split(/[\s.'’-]+/),
  ].map((p) => p?.trim().toLowerCase() ?? '')
  return parts.some((p) => p.length >= 4 && lower.includes(p))
}

/**
 * A new password: at least 8 characters (letters, numbers, spaces — any mix; a short sentence is
 * fine), and not something easy to guess: a common password, a simple pattern, or the person's
 * own name or email. Kept exactly as typed (no trimming).
 */
export function checkPassword(value: string, context: { email?: string; name?: string } = {}): AccountMessage | null {
  if (!value) return 'required'
  if (value.length < PASSWORD_MIN || value.length > PASSWORD_MAX) return 'passwordTooShort'
  const lower = value.toLowerCase()
  return COMMON_PASSWORDS.has(lower) || isSimplePattern(lower) || containsIdentity(lower, context)
    ? 'passwordCommon'
    : null
}

export const checkConfirmPassword = (value: string, password: string): AccountMessage | null =>
  !value ? 'required' : value !== password ? 'passwordMismatch' : null

/** How a form field is checked in the browser (same rules as on the server). */
export type FieldRule =
  | 'name'
  | 'lastName'
  | 'email'
  | 'mobile'
  | 'requiredMobile'
  | 'ward'
  | 'newPassword'
  | 'confirmPassword'
  | 'required'

type Values = { get(name: string): unknown }
const str = (value: unknown) => (typeof value === 'string' ? value : '')

export function checkFieldRule(rule: FieldRule, value: string, values: Values): AccountMessage | null {
  switch (rule) {
    case 'name':
      return checkName(value)
    case 'lastName':
      return checkLastName(value)
    case 'email':
      return checkEmail(value)
    case 'mobile':
      return checkMobile(value)
    case 'requiredMobile':
      return checkRequiredMobile(value)
    case 'ward':
      return checkWard(value)
    case 'newPassword':
      return checkPassword(value, { email: str(values.get('email')), name: str(values.get('name')) })
    case 'confirmPassword':
      return checkConfirmPassword(value, str(values.get('password')))
    case 'required':
      return value ? null : 'required'
  }
}

// --- Whole forms (server) ----------------------------------------------------------------------

const field = (form: FormData, name: string) => str(form.get(name))

/** The email of a form, checked and in lower case — or null. */
export const normaliseEmail = (form: FormData) => {
  const email = field(form, 'email')
  return checkEmail(email) ? null : tidyText(email).toLowerCase()
}

/** "password" + "confirmPassword" of a form; `context` = the person's email / name if known. */
export function newPasswordErrors(form: FormData, context: { email?: string; name?: string } = {}): FieldErrors {
  const password = field(form, 'password')
  const errors: FieldErrors = {}
  const problem = checkPassword(password, context)
  if (problem) errors.password = problem
  const confirm = checkConfirmPassword(field(form, 'confirmPassword'), password)
  if (confirm) errors.confirmPassword = confirm
  return errors
}

export const hasErrors = (errors: FieldErrors) => Object.keys(errors).length > 0

/**
 * Spam checks of the registration form: the hidden "honeypot" field filled in (a robot: it is told
 * "check your email" and nothing is stored), or sent implausibly fast / long after the page opened
 * (more likely a person with autofill: asked to press the button again).
 */
export function botCheck(form: FormData, now: number): 'robot' | 'retry' | null {
  if (field(form, HONEYPOT_FIELD).trim()) return 'robot'
  const startedAt = Number(form.get('startedAt'))
  if (!Number.isFinite(startedAt) || startedAt <= 0) return 'robot'
  const elapsed = now - startedAt
  return elapsed < LIMITS.minFillMs || elapsed > LIMITS.maxFillMs ? 'retry' : null
}

export type Registration = {
  /** First name. */
  name: string
  lastName: string
  email: string
  mobile: string
  ward?: string
  password: string
  preferredLanguage: 'kn' | 'en'
}

export type RegistrationResult =
  | { ok: true; data: Registration }
  | { ok: false; reason: 'robot' }
  | { ok: false; reason: 'retry' }
  | { ok: false; reason: 'invalid'; fields: FieldErrors }

export function parseRegistration(form: FormData, now: number): RegistrationResult {
  const bot = botCheck(form, now)
  if (bot === 'robot') return { ok: false, reason: 'robot' }
  if (bot === 'retry') return { ok: false, reason: 'retry' }
  const errors: FieldErrors = {}
  const nameProblem = checkName(field(form, 'name'))
  if (nameProblem) errors.name = nameProblem
  const lastNameProblem = checkLastName(field(form, 'lastName'))
  if (lastNameProblem) errors.lastName = lastNameProblem
  const emailProblem = checkEmail(field(form, 'email'))
  if (emailProblem) errors.email = emailProblem
  const mobileProblem = checkRequiredMobile(field(form, 'mobile'))
  if (mobileProblem) errors.mobile = mobileProblem
  const wardProblem = checkWard(field(form, 'ward'))
  if (wardProblem) errors.ward = wardProblem
  const name = tidyText(field(form, 'name'))
  const email = tidyText(field(form, 'email')).toLowerCase()
  Object.assign(errors, newPasswordErrors(form, { email, name }))
  if (hasErrors(errors)) return { ok: false, reason: 'invalid', fields: errors }
  const ward = tidyText(field(form, 'ward'))
  return {
    ok: true,
    data: {
      name,
      lastName: tidyText(field(form, 'lastName')),
      email,
      mobile: normaliseMobile(field(form, 'mobile'))!,
      ...(ward && { ward }),
      password: field(form, 'password'),
      preferredLanguage: form.get('language') === 'en' ? 'en' : 'kn',
    },
  }
}
