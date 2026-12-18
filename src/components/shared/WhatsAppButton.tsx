import type { MouseEventHandler } from 'react'

import { WhatsApp } from '@/components/icons/brand/WhatsApp'

/**
 * The one WhatsApp button used across the site (share bar, corrections box, contacts).
 * - variant "text": logo with a word next to it, for rows of buttons.
 * - variant "icon": a round logo-only button for tight spaces; `label` is then read aloud only.
 * Give `href` for a plain link (wa.me), or `onClick` when the link must be built at tap time.
 */
export function WhatsAppButton({
  label,
  href,
  onClick,
  variant = 'text',
  size = 'md',
  className = '',
}: {
  label: string
  href?: string
  onClick?: MouseEventHandler<HTMLButtonElement>
  variant?: 'text' | 'icon'
  size?: 'md' | 'lg'
  className?: string
}) {
  const h = size === 'lg' ? 'h-12' : 'h-11'
  const shape =
    variant === 'icon'
      ? `${h} ${size === 'lg' ? 'w-12' : 'w-11'} shrink-0 justify-center`
      : `${h} justify-center gap-2 px-4 text-sm font-semibold text-ink`
  const cls = `inline-flex items-center rounded-full border border-border bg-surface shadow-sm hover:border-primary focus-visible:outline-2 focus-visible:outline-primary ${shape} ${className}`
  const logo = (
    <WhatsApp
      width={variant === 'icon' ? 28 : 24}
      height={variant === 'icon' ? 28 : 24}
      aria-hidden
    />
  )
  const a11y = variant === 'icon' ? { 'aria-label': label, title: label } : {}
  const content = (
    <>
      {logo}
      {variant === 'text' && <span className="truncate">{label}</span>}
    </>
  )

  if (href) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={cls} {...a11y}>
        {content}
      </a>
    )
  }
  return (
    <button type="button" onClick={onClick} className={cls} {...a11y}>
      {content}
    </button>
  )
}

/** wa.me link: to one number (digits with country code), or to a chat the visitor picks. */
export const whatsappLink = (text: string, number = '') =>
  `https://wa.me/${number.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`
