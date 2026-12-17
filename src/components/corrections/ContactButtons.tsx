'use client'

import { Gmail } from '@/components/icons/brand/Gmail'
import { WhatsApp } from '@/components/icons/brand/WhatsApp'
import { Icon } from '@/components/shared/Icon'

import { type CorrectionsTexts, emailHref, whatsappHref } from './contact'

/**
 * WhatsApp and Email buttons with the current page already named in the message. The link is
 * built when tapped, so a cached page still sends the right address.
 */
export function ContactButtons({
  texts,
  size = 'lg',
}: {
  texts: CorrectionsTexts
  size?: 'lg' | 'md'
}) {
  const h = size === 'lg' ? 'h-12' : 'h-11'
  return (
    <div className="flex gap-2">
      {texts.whatsapp && texts.whatsappButton && (
        <button
          type="button"
          onClick={() => window.open(whatsappHref(texts), '_blank', 'noopener,noreferrer')}
          className={`inline-flex ${h} flex-1 items-center justify-center gap-2 rounded-full border border-border bg-surface px-4 text-sm font-semibold text-ink shadow-sm hover:border-primary`}
        >
          <WhatsApp width={26} height={26} aria-hidden />
          {texts.whatsappButton}
        </button>
      )}
      {texts.email && texts.emailButton && (
        <button
          type="button"
          onClick={() => window.location.assign(emailHref(texts))}
          className={`inline-flex ${h} flex-1 items-center justify-center gap-2 rounded-full border border-border bg-surface px-4 text-sm font-semibold text-ink shadow-sm hover:border-primary`}
        >
          {/* Gmail's own logo for a Gmail address, otherwise a plain envelope. */}
          {/@gmail\.com$/i.test(texts.email) ? (
            <Gmail width={24} height={24} aria-hidden />
          ) : (
            <Icon name="envelope" className="size-6 text-[#1a73e8]" />
          )}
          {texts.emailButton}
        </button>
      )}
    </div>
  )
}
