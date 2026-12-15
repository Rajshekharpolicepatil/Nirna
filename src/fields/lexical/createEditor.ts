import {
  AlignFeature,
  BlockquoteFeature,
  BoldFeature,
  FixedToolbarFeature,
  HeadingFeature,
  HorizontalRuleFeature,
  IndentFeature,
  InlineToolbarFeature,
  ItalicFeature,
  lexicalEditor,
  OrderedListFeature,
  ParagraphFeature,
  TextStateFeature,
  UnderlineFeature,
  UnorderedListFeature,
} from '@payloadcms/richtext-lexical'

import { TEXT_COLORS } from './colors'
import { linkFeature } from './linkFeature'
import { TypographyBlockFeature } from './typographyBlock/feature.server'

type Preset = 'inline' | 'body'

type Options = {
  /**
   * Offer "Heading 1". Only for a field that IS the page title: every page already prints its
   * title as the one h1, and a second h1 confuses screen readers and search engines.
   */
  h1?: boolean
}

/** Colour picker (Payload's built-in text state): saves the token, see colors.ts. */
const colorFeature = () =>
  TextStateFeature({
    state: {
      color: Object.fromEntries(
        Object.entries(TEXT_COLORS).map(([token, { label, css }]) => [
          token,
          { label, css: { color: css } },
        ]),
      ),
    },
  })

/** Features every preset has: text, bold/italic/underline, links, colour. */
const inlineFeatures = () => [
  ParagraphFeature(),
  BoldFeature(),
  ItalicFeature(),
  UnderlineFeature(),
  linkFeature(),
  colorFeature(),
]

/**
 * Builds a rich-text editor. Use the ready-made presets below in field configs.
 *
 * Every node type that saved content may hold stays registered in `body` (headings h1–h5,
 * lists, links, typography blocks, alignment/indent), so older text always opens, even where the
 * toolbar no longer offers that option.
 */
export const createEditor = (preset: Preset, { h1 = false }: Options = {}) => {
  if (preset === 'inline') {
    return lexicalEditor({ features: [...inlineFeatures(), InlineToolbarFeature()] })
  }

  return lexicalEditor({
    features: [
      ...inlineFeatures(),
      HeadingFeature({ enabledHeadingSizes: h1 ? ['h1', 'h2', 'h3', 'h4'] : ['h2', 'h3', 'h4'] }),
      TypographyBlockFeature(),
      UnorderedListFeature(),
      OrderedListFeature(),
      AlignFeature(),
      IndentFeature(),
      BlockquoteFeature(),
      HorizontalRuleFeature(),
      FixedToolbarFeature(),
      InlineToolbarFeature(),
    ],
  })
}

/**
 * Short text (a heading or a one-line field): bold, italic, underline, link, colour.
 * No headings, lists or blocks.
 */
export const inlineEditor = createEditor('inline')

/**
 * Long text (news, event descriptions, places, page text sections): inline features plus
 * headings h2–h4, subheadings, lists, alignment, indent, quote, divider and the toolbars.
 * Also the site-wide default (payload.config.ts `editor`).
 */
export const bodyEditor = createEditor('body')
