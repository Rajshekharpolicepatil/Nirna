import { Container } from '@/components/shared/Container'
import { SuggestForm } from '@/components/places/SuggestForm'
import type { SuggestBoxBlock as SuggestBoxBlockProps } from '@/payload-types'

import type { BlockContext } from '../shared'

export function SuggestBoxBlockComponent({
  block,
  locale,
}: { block: SuggestBoxBlockProps } & BlockContext) {
  const f = block.form ?? {}
  if (!block.openLabel) return null
  return (
    <section className="py-8 sm:py-10">
      <Container>
        <SuggestForm
          id={`suggest-${block.id ?? 'x'}`}
          section={block.section ?? 'other'}
          locale={locale}
          labels={{
            heading: block.heading ?? '',
            text: block.text ?? '',
            open: block.openLabel,
            close: block.closeLabel ?? '',
            kind: f.kindLabel ?? '',
            kindNew: f.kindNewLabel ?? '',
            kindCorrection: f.kindCorrectionLabel ?? '',
            placeName: f.placeNameLabel ?? '',
            location: f.locationLabel ?? '',
            details: f.detailsLabel ?? '',
            detailsHelp: f.detailsHelp ?? '',
            submitterName: f.submitterNameLabel ?? '',
            contact: f.contactLabel ?? '',
            optional: f.optionalLabel ?? '',
            submit: f.submitLabel ?? '',
            sending: f.sendingLabel ?? '',
            privacy: f.privacyNote ?? '',
            success: f.successText ?? '',
            invalid: f.invalidText ?? '',
            rate: f.rateLimitText ?? '',
            error: f.errorText ?? '',
          }}
        />
      </Container>
    </section>
  )
}
