import type { SiteSetting } from '@/payload-types'

/** Set for the rest of the visit once the first-visit panel has been shown (the app popup waits). */
export const SHOWN_THIS_VISIT_KEY = 'nirna-corrections-shown'
/** Set for good once the visitor closes the panel. */
export const SEEN_KEY = 'nirna-corrections-seen'

export type CorrectionsTexts = {
  whatsapp: string // digits only, with country code
  email: string
  heading: string
  message: string
  whatsappButton: string
  emailButton: string
  okButton: string
  boxHeading: string
  boxText: string
  template: string
}

/** Site Settings › Corrections notice, or null when it's off or has no way to contact. */
export function correctionsFrom(settings: SiteSetting): CorrectionsTexts | null {
  const c = settings.corrections
  if (!c || c.enabled === false) return null
  const whatsapp = (c.whatsappNumber ?? '').replace(/\D/g, '')
  const email = (c.email ?? '').trim()
  if (!whatsapp && !email) return null
  return {
    whatsapp,
    email,
    heading: c.heading ?? '',
    message: c.message ?? '',
    whatsappButton: c.whatsappButton ?? '',
    emailButton: c.emailButton ?? '',
    okButton: c.okButton ?? '',
    boxHeading: c.boxHeading ?? '',
    boxText: c.boxText ?? '',
    template: c.messageTemplate ?? '',
  }
}

/** The current page's name (the title before " | site name") and address, read when tapped. */
function currentPage() {
  const page = document.title.split(' | ')[0]?.trim() || document.title
  return { page, url: window.location.href }
}

const fill = (template: string, page: string, url: string) =>
  template.replaceAll('{page}', page).replaceAll('{url}', url)

export function whatsappHref(texts: CorrectionsTexts): string {
  const { page, url } = currentPage()
  const text = texts.template ? fill(texts.template, page, url) : `${page}: ${url}`
  return `https://wa.me/${texts.whatsapp}?text=${encodeURIComponent(`${text}\n`)}`
}

export function emailHref(texts: CorrectionsTexts): string {
  const { page, url } = currentPage()
  const subject = texts.template ? fill(texts.template, page, '').replace(/[\s:–-]+$/, '') : page
  return `mailto:${texts.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(`${url}\n\n`)}`
}
