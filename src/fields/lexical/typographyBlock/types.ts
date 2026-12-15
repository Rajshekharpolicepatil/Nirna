import type { SerializedElementNode, Spread } from '@payloadcms/richtext-lexical/lexical'

import type { DisplayVariant, LabelVariant, SubHeadingVariant } from '@/components/Typography'

/** Every variant a saved typography block may hold (the website renders all of them). */
export type TypographyBlockVariant = SubHeadingVariant | LabelVariant | DisplayVariant

/**
 * Variants the editor offers, with their admin names. Label and display variants are left out to
 * keep the toolbar simple; text saved with them earlier still opens and renders.
 */
export const TOOLBAR_VARIANTS: { variant: TypographyBlockVariant; label: string }[] = [
  { variant: 's2', label: 'Subheading – large' },
  { variant: 's1', label: 'Subheading – medium' },
  { variant: 's3', label: 'Subheading – small' },
]

const ALL_VARIANTS = new Set<string>([
  's1', 's2', 's3',
  'l1', 'l2', 'l3', 'l4', 'l5', 'l6', 'l7', 'l8',
  'd1', 'd2', 'd3', 'd4', 'd5',
])

export const isTypographyBlockVariant = (value: unknown): value is TypographyBlockVariant =>
  typeof value === 'string' && ALL_VARIANTS.has(value)

export type SerializedTypographyBlockNode = Spread<
  {
    type: 'typographyBlock'
    variant: TypographyBlockVariant
    version: 1
  },
  SerializedElementNode
>
