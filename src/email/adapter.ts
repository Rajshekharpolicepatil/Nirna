import type { EmailAdapter, SendEmailOptions } from 'payload'

/**
 * Outgoing email through an SMTP mailbox (Gmail by default) with Payload's Nodemailer adapter, and
 * a thin layer around it for EVERY email — Payload's own (confirmation, password reset) and ours:
 * - addresses reserved for examples and tests are never emailed (the automated tests create many
 *   accounts on them; they are not real mailboxes), so the local site may send real email;
 * - the reply-to address (EMAIL_REPLY_TO) is added, so answers reach the office.
 */

type Address = string | { address: string; name?: string }

/** "Name <address>" or just "address" (EMAIL_FROM); null when it is not an email address. */
export function parseSender(value: string | undefined, fallbackName: string): { name: string; address: string } | null {
  const text = value?.trim()
  if (!text) return null
  const named = /^(.*)<\s*([^<>\s]+@[^<>\s]+)\s*>$/.exec(text)
  if (named) return { name: named[1]!.trim().replace(/^"(.*)"$/, '$1') || fallbackName, address: named[2]! }
  return /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(text) ? { name: fallbackName, address: text } : null
}

/**
 * Domains that are never real mailboxes (RFC 2606 / 6761): .local, .test, .invalid, .example,
 * .localhost and example.com / .net / .org — used by tests, and by anonymised accounts.
 */
const RESERVED = /(?:\.(?:local|test|invalid|example|localhost)|@localhost|@example\.(?:com|net|org))$/i

const addressOf = (a: Address) => (typeof a === 'string' ? (/<([^>]+)>/.exec(a)?.[1] ?? a) : a.address).trim()

export const isReservedAddress = (address: string) => RESERVED.test(addressOf(address))

/** The recipients that can really be emailed. */
export function deliverableRecipients(to: SendEmailOptions['to']): Address[] {
  const list = (Array.isArray(to) ? to : to ? [to] : []) as Address[]
  return list.filter((a) => !isReservedAddress(addressOf(a)))
}

export async function guardedEmailAdapter(
  adapter: EmailAdapter | Promise<EmailAdapter>,
  { replyTo }: { replyTo?: string } = {},
): Promise<EmailAdapter> {
  const build = await adapter
  return (args) => {
    const inner = build(args)
    return {
      ...inner,
      sendEmail: async (message: SendEmailOptions) => {
        const to = deliverableRecipients(message.to)
        if (!to.length) {
          args.payload.logger.info(`Email not sent (test address only): ${String(message.subject ?? '')}`)
          return undefined
        }
        return inner.sendEmail({ ...message, to, ...(replyTo && !message.replyTo && { replyTo }) })
      },
    }
  }
}

export const GMAIL_HOST = 'smtp.gmail.com'
const SITE_SENDER_NAME = 'NIRNA Digital Village'

export type SmtpSettings = {
  transport: {
    host: string
    port: number
    secure: boolean
    requireTLS: boolean
    auth: { user: string; pass: string }
    connectionTimeout: number
    greetingTimeout: number
    socketTimeout: number
  }
  from: { name: string; address: string }
  replyTo?: string
}

/**
 * The mailbox settings from the server environment:
 * - SMTP_USER + SMTP_PASS (required): the mailbox and its password — for Gmail an App Password
 *   (Google Account → Security → 2-Step Verification → App passwords), never the normal password;
 * - SMTP_HOST / SMTP_PORT (optional): smtp.gmail.com and 465 unless set (587 uses STARTTLS);
 * - EMAIL_FROM (optional): "Name <address>" or the address; the mailbox itself by default. Gmail
 *   sends only as the signed-in mailbox (or an alias added in Gmail), so keep that address;
 * - EMAIL_REPLY_TO (optional): where replies go.
 * Null — emails are then only written to the server log — when the mailbox is not set, or when no
 * sender address can be worked out (a warning says so).
 */
export function smtpSettings(env: Record<string, string | undefined>): SmtpSettings | null {
  const user = env.SMTP_USER?.trim()
  const host = env.SMTP_HOST?.trim() || GMAIL_HOST
  // Google shows App Passwords in groups of four ("abcd efgh ijkl mnop"); the spaces are not part of it.
  const pass = host === GMAIL_HOST ? env.SMTP_PASS?.replace(/\s+/g, '') : env.SMTP_PASS
  if (!user || !pass) return null
  const from = parseSender(env.EMAIL_FROM || user, SITE_SENDER_NAME)
  if (!from) {
    console.warn('Email is OFF: set EMAIL_FROM to "Name <address>" (SMTP_USER is not an email address).')
    return null
  }
  const port = Number.parseInt(env.SMTP_PORT ?? '', 10) || 465
  return {
    transport: {
      host,
      port,
      secure: port === 465,
      requireTLS: port === 587,
      auth: { user, pass },
      // Fail within seconds rather than minutes when the mail server cannot be reached.
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    },
    from,
    replyTo: env.EMAIL_REPLY_TO?.trim() || undefined,
  }
}
