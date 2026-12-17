import { Container } from '@/components/shared/Container'

import { ContactButtons } from './ContactButtons'
import type { CorrectionsTexts } from './contact'

/** "Spotted a mistake on this page?" with WhatsApp / Email, at the end of every page. */
export function CorrectionsBox({ texts }: { texts: CorrectionsTexts }) {
  if (!texts.boxHeading) return null
  return (
    <Container className="py-8">
      <aside
        aria-labelledby="corrections-box-heading"
        className="mx-auto max-w-xl rounded-2xl border border-dashed border-border bg-surface-muted p-4 sm:p-5"
      >
        <h2 id="corrections-box-heading" className="font-semibold text-ink">
          {texts.boxHeading}
        </h2>
        {texts.boxText && <p className="mt-1 text-sm text-ink-muted">{texts.boxText}</p>}
        <div className="mt-3">
          <ContactButtons texts={texts} size="md" />
        </div>
      </aside>
    </Container>
  )
}
