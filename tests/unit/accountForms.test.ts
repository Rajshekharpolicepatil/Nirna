import { describe, expect, it } from 'vitest'

import {
  botCheck,
  checkEmail,
  checkFieldRule,
  checkLastName,
  checkMobile,
  checkName,
  checkRequiredMobile,
  checkPassword,
  newPasswordErrors,
  normaliseMobile,
  parseRegistration,
  PASSWORD_MIN,
} from '@/utilities/accountForms'
import { HONEYPOT_FIELD } from '@/utilities/suggestion'
import { fill, renderEmail } from '@/email/layout'

/** The account forms' checks — the same rules run in the browser and on the server. */
const NOW = 1_800_000_000_000
const form = (fields: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(fields)) f.set(k, v)
  return f
}
const good = {
  name: 'Lakshmi',
  lastName: 'Patil',
  email: '  Lakshmi@Example.COM ',
  mobile: '+91 98450 12345',
  ward: 'Ward 2',
  password: 'correct horse',
  confirmPassword: 'correct horse',
  language: 'en',
  startedAt: String(NOW - 20_000),
}

describe('one field at a time', () => {
  it('names: letters of any script with spaces, dots, apostrophes and hyphens', () => {
    for (const name of ['Lakshmi Patil', 'ಲಕ್ಷ್ಮಿ ಪಾಟೀಲ', 'S. R. Patil', "D'Souza", 'Anne-Marie']) expect(checkName(name), name).toBeNull()
    expect(checkName('   ')).toBe('required')
    for (const name of ['12345', 'A', 'Ravi 2', 'www.spam.com/x', 'x'.repeat(121)]) expect(checkName(name), name).toBe('nameInvalid')
  })

  it('emails: a real-looking address', () => {
    for (const email of ['name@gmail.com', 'ravi.k+news@example.co.in', ' Name@Example.COM ']) expect(checkEmail(email), email).toBeNull()
    expect(checkEmail('')).toBe('required')
    for (const email of ['abc', 'gmail.com', 'a@b', 'a@@b.com', 'a b@c.com', '.a@b.com', 'a..b@c.com', 'a@b.c']) {
      expect(checkEmail(email), email).toBe('emailInvalid')
    }
  })

  it('mobile numbers: Indian 10-digit numbers, stored as +91…; optional', () => {
    expect(normaliseMobile('98450 12345')).toBe('+919845012345')
    expect(normaliseMobile('+91 98450-12345')).toBe('+919845012345')
    expect(normaliseMobile('09845012345')).toBe('+919845012345')
    expect(normaliseMobile('919845012345')).toBe('+919845012345')
    expect(normaliseMobile('')).toBe('')
    for (const mobile of ['0000000000', '12345', '5845012345', '98450123456', 'abcdefghij']) {
      expect(checkMobile(mobile), mobile).toBe('mobileInvalid')
    }
  })

  it('passwords: at least 8 characters and not easy to guess (no forced symbols; a short sentence is fine)', () => {
    expect(checkPassword('correct horse')).toBeNull()
    expect(checkPassword('Green fields 2026')).toBeNull()
    expect(checkPassword('')).toBe('required')
    expect(checkPassword('short')).toBe('passwordTooShort')
    for (const pw of ['12345678', 'password', 'Password123', 'aaaaaaaa', 'abcdefgh', 'qwertyui', '87654321', 'nirna123']) {
      expect(checkPassword(pw), pw).toBe('passwordCommon')
    }
    // Not the person's own name or email.
    expect(checkPassword('lakshmi2026!', { name: 'Lakshmi Patil' })).toBe('passwordCommon')
    expect(checkPassword('ravikumar99', { email: 'ravikumar@gmail.com' })).toBe('passwordCommon')
    // Kept exactly as typed (spaces count).
    expect(checkPassword(' a'.repeat(PASSWORD_MIN / 2 + 1))).toBeNull()
  })

  it('the browser uses the same rules, including "confirm password"', () => {
    const values = form({ email: 'lakshmi@gmail.com', name: 'Lakshmi Patil', password: 'Green fields 2026' })
    expect(checkFieldRule('email', 'nope', values)).toBe('emailInvalid')
    expect(checkFieldRule('newPassword', 'lakshmi2026!', values)).toBe('passwordCommon')
    expect(checkFieldRule('confirmPassword', 'Green fields 2025', values)).toBe('passwordMismatch')
    expect(checkFieldRule('confirmPassword', 'Green fields 2026', values)).toBeNull()
    expect(checkFieldRule('required', '', values)).toBe('required')
    expect(newPasswordErrors(form({ password: 'Green fields 2026', confirmPassword: '' }))).toEqual({ confirmPassword: 'required' })
  })
})

describe('registration form', () => {
  it('accepts a valid form and normalises the email and mobile', () => {
    const r = parseRegistration(form(good), NOW)
    expect(r).toMatchObject({
      ok: true,
      data: { email: 'lakshmi@example.com', name: 'Lakshmi', lastName: 'Patil', mobile: '+919845012345', preferredLanguage: 'en' },
    })
  })

  it('first name, last name and mobile number are required; ward is optional', () => {
    const r = parseRegistration(form({ ...good, name: '', lastName: ' ', mobile: '', ward: '' }), NOW)
    expect(r).toEqual({ ok: false, reason: 'invalid', fields: { name: 'required', lastName: 'required', mobile: 'required' } })
    const noWard = parseRegistration(form({ ...good, ward: '' }), NOW)
    expect(noWard.ok && noWard.data).not.toHaveProperty('ward')
  })

  it('a last name may be a single initial; digits are refused', () => {
    expect(checkLastName('K')).toBeNull()
    expect(checkLastName('Police Patil')).toBeNull()
    expect(checkLastName('ಪಾಟೀಲ')).toBeNull()
    expect(checkLastName('123')).toBe('nameInvalid')
    expect(checkRequiredMobile('')).toBe('required')
    expect(checkRequiredMobile('12')).toBe('mobileInvalid')
    expect(checkRequiredMobile('98450 12345')).toBeNull()
  })

  it('says which fields are wrong — all of them at once', () => {
    const r = parseRegistration(
      form({ ...good, name: '12345', lastName: '9', email: 'not-an-email', mobile: '12', password: '12345678', confirmPassword: 'x' }),
      NOW,
    )
    expect(r).toEqual({
      ok: false,
      reason: 'invalid',
      fields: {
        name: 'nameInvalid',
        lastName: 'nameInvalid',
        email: 'emailInvalid',
        mobile: 'mobileInvalid',
        password: 'passwordCommon',
        confirmPassword: 'passwordMismatch',
      },
    })
  })

  it('robots are refused quietly; a too-quick (autofilled) form is asked to be sent again', () => {
    expect(parseRegistration(form({ ...good, [HONEYPOT_FIELD]: 'x' }), NOW)).toEqual({ ok: false, reason: 'robot' })
    expect(botCheck(form({ ...good, startedAt: '' }), NOW)).toBe('robot')
    expect(parseRegistration(form({ ...good, startedAt: String(NOW - 500) }), NOW)).toEqual({ ok: false, reason: 'retry' })
    expect(botCheck(form(good), NOW)).toBeNull()
  })
})

describe('account emails', () => {
  it('fills placeholders and escapes HTML', () => {
    expect(fill('Hello {name}, {unknown}', { name: 'Ravi' })).toBe('Hello Ravi, {unknown}')
    const html = renderEmail({ lang: 'kn', siteName: 'NIRNA', heading: '<b>x</b>', body: 'a\n\nb', buttonLabel: 'Go', url: 'https://x.test/?a=1&b=2' })
    expect(html).toContain('&lt;b&gt;x&lt;/b&gt;')
    expect(html).toContain('href="https://x.test/?a=1&amp;b=2"')
    expect(html).toContain('lang="kn"')
  })
})
