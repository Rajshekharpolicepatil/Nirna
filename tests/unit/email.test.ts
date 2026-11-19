import type { EmailAdapter, Payload } from 'payload'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { deliverableRecipients, guardedEmailAdapter, isReservedAddress, parseSender, smtpSettings } from '@/email/adapter'
import {
  accessExpiringNotice,
  deletionRequestNotice,
  notifyOffice,
  officeRecipients,
  suggestionNotice,
  syncProblemNotice,
} from '@/email/officeNotices'

/** Email settings (SMTP_*, EMAIL_*), the test-address guard, reply-to and the office notices. */

describe('sender (EMAIL_FROM)', () => {
  it('reads "Name <address>" or a plain address', () => {
    expect(parseSender('NIRNA Digital Village <no-reply@nirna.in>', 'X')).toEqual({ name: 'NIRNA Digital Village', address: 'no-reply@nirna.in' })
    expect(parseSender('"Gram Panchayat" <office@nirna.in>', 'X')).toEqual({ name: 'Gram Panchayat', address: 'office@nirna.in' })
    expect(parseSender(' no-reply@nirna.in ', 'NIRNA')).toEqual({ name: 'NIRNA', address: 'no-reply@nirna.in' })
    for (const bad of [undefined, '', 'nirna', 'NIRNA <nirna>']) expect(parseSender(bad, 'X'), String(bad)).toBeNull()
  })
})

describe('mailbox settings (SMTP_*, EMAIL_FROM, EMAIL_REPLY_TO)', () => {
  it('no mailbox, no email', () => {
    expect(smtpSettings({})).toBeNull()
    expect(smtpSettings({ SMTP_USER: 'village@gmail.com' })).toBeNull()
    expect(smtpSettings({ SMTP_USER: 'village@gmail.com', SMTP_PASS: '   ' })).toBeNull()
  })

  it('Gmail by default: port 465 over TLS, sender = the mailbox, App Password spaces removed', () => {
    const s = smtpSettings({ SMTP_USER: ' village@gmail.com ', SMTP_PASS: 'abcd efgh ijkl mnop', EMAIL_REPLY_TO: 'office@nirna.in' })
    expect(s?.transport).toMatchObject({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      requireTLS: false,
      auth: { user: 'village@gmail.com', pass: 'abcdefghijklmnop' },
    })
    expect(s?.from).toEqual({ name: 'NIRNA Digital Village', address: 'village@gmail.com' })
    expect(s?.replyTo).toBe('office@nirna.in')
  })

  it('port 587 uses STARTTLS; EMAIL_FROM sets the name; other servers keep the password as typed', () => {
    const s = smtpSettings({
      SMTP_HOST: 'smtp.example.org',
      SMTP_PORT: '587',
      SMTP_USER: 'apikey',
      SMTP_PASS: 'pass with spaces',
      EMAIL_FROM: 'Gram Panchayat <office@nirna.in>',
    })
    expect(s?.transport).toMatchObject({ host: 'smtp.example.org', port: 587, secure: false, requireTLS: true })
    expect(s?.transport.auth.pass).toBe('pass with spaces')
    expect(s?.from).toEqual({ name: 'Gram Panchayat', address: 'office@nirna.in' })
  })

  it('a user name that is not an address needs EMAIL_FROM (email stays off, with a warning)', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    expect(smtpSettings({ SMTP_HOST: 'smtp.example.org', SMTP_USER: 'apikey', SMTP_PASS: 'x' })).toBeNull()
    expect(warn).toHaveBeenCalled()
    warn.mockRestore()
  })
})

describe('never emailing test addresses', () => {
  it('reserved domains are recognised, real ones are not', () => {
    for (const a of ['x@test.local', 'x@deleted-1.invalid', 'a@site.test', 'b@example.com', 'c@example.org', '"Ravi" <r@y.local>']) {
      expect(isReservedAddress(a), a).toBe(true)
    }
    for (const a of ['someone@gmail.com', 'office@nirna.in', 'x@example.co.in', 'y@local-shop.com']) expect(isReservedAddress(a), a).toBe(false)
    expect(deliverableRecipients(['a@gmail.com', 'b@test.local', { address: 'c@nirna.in' }])).toEqual(['a@gmail.com', { address: 'c@nirna.in' }])
  })

  it('the adapter skips test-only emails, filters the rest and adds the reply-to address', async () => {
    const sent: unknown[] = []
    const inner: EmailAdapter = () => ({
      name: 'fake',
      defaultFromAddress: 'no-reply@nirna.in',
      defaultFromName: 'NIRNA',
      sendEmail: async (message) => {
        sent.push(message)
        return 'ok'
      },
    })
    const logger = { info: vi.fn() }
    const adapter = (await guardedEmailAdapter(inner, { replyTo: 'office@nirna.in' }))({ payload: { logger } as unknown as Payload })
    expect(await adapter.sendEmail({ to: 'x@test.local', subject: 'Confirm' })).toBeUndefined()
    expect(sent).toHaveLength(0)
    expect(logger.info).toHaveBeenCalled()
    await adapter.sendEmail({ to: ['me@gmail.com', 'x@test.local'], subject: 'Reset' })
    expect(sent[0]).toMatchObject({ to: ['me@gmail.com'], subject: 'Reset', replyTo: 'office@nirna.in' })
    await adapter.sendEmail({ to: 'me@gmail.com', subject: 'Own', replyTo: 'someone@nirna.in' })
    expect(sent[1]).toMatchObject({ replyTo: 'someone@nirna.in' })
  })
})

describe('office notices (EMAIL_NOTIFY_TO)', () => {
  afterEach(() => {
    delete process.env.EMAIL_NOTIFY_TO
  })
  const fakePayload = (sendEmail = vi.fn(async () => undefined)) =>
    ({ sendEmail, findGlobal: async () => ({ siteName: 'NIRNA Digital Village' }), logger: { error: vi.fn() } }) as unknown as Payload & {
      sendEmail: typeof sendEmail
    }

  it('no address set: nothing is sent', async () => {
    const payload = fakePayload()
    expect(await notifyOffice(payload, deletionRequestNotice(5))).toBe(false)
    expect(payload.sendEmail).not.toHaveBeenCalled()
  })

  it('sends to every address listed, with a link into the admin', async () => {
    process.env.EMAIL_NOTIFY_TO = 'office@nirna.in, sarpanch@nirna.in'
    expect(officeRecipients()).toEqual(['office@nirna.in', 'sarpanch@nirna.in'])
    const payload = fakePayload()
    expect(await notifyOffice(payload, deletionRequestNotice(5))).toBe(true)
    const message = (payload.sendEmail.mock.calls[0] as unknown as [{ to: string[]; subject: string; html: string }])[0]
    expect(message.to).toEqual(['office@nirna.in', 'sarpanch@nirna.in'])
    expect(message.subject).toBe('Account deletion request — NIRNA Digital Village')
    expect(message.html).toContain('/admin/collections/residents/5')
  })

  it('a failed notice never breaks what triggered it', async () => {
    process.env.EMAIL_NOTIFY_TO = 'office@nirna.in'
    const payload = fakePayload(vi.fn(async () => Promise.reject(new Error('down'))))
    expect(await notifyOffice(payload, deletionRequestNotice(5))).toBe(false)
  })

  it('the four notices carry what the office needs (and no contact details)', () => {
    const s = suggestionNotice({ id: 9, placeName: 'Old well', location: 'Near the school' })
    expect(s.body).toContain('“Old well” (Near the school)')
    expect(s.path).toBe('/admin/collections/content-submissions/9')
    const a = accessExpiringNotice({ id: 3, name: 'Ravi', date: '25 Nov 2026, 10:00 am', modules: 'Events' })
    expect(a.subject).toBe('Staff access ends soon: Ravi')
    const failed = syncProblemNotice({
      logId: 7,
      status: 'partial',
      sources: [
        { sourceName: 'GNews', status: 'failed' },
        { sourceName: 'PIB', status: 'success' },
      ],
      otherErrors: 0,
    })
    expect(failed.subject).toBe('News sync partly failed')
    expect(failed.body).toContain('• GNews: failed')
    expect(failed.body).not.toContain('PIB')
  })
})
