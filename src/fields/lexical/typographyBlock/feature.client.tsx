'use client'

import type { ToolbarGroup } from '@payloadcms/richtext-lexical'
import { createClientFeature } from '@payloadcms/richtext-lexical/client'
import {
  $createParagraphNode,
  $getSelection,
  $isRangeSelection,
  type BaseSelection,
  type LexicalEditor,
} from '@payloadcms/richtext-lexical/lexical'
import { $setBlocksType } from '@payloadcms/richtext-lexical/lexical/selection'

import { $createTypographyBlockNode, $isTypographyBlockNode, TypographyBlockNode } from './node'
import { TOOLBAR_VARIANTS, type TypographyBlockVariant } from './types'

const isActive = (selection: BaseSelection | null, variant: TypographyBlockVariant): boolean => {
  if (!$isRangeSelection(selection)) return false
  const block = selection.anchor.getNode().getTopLevelElement()
  return $isTypographyBlockNode(block) && block.getVariant() === variant
}

/** Turns the selected blocks into this style; picking the active style again makes them paragraphs. */
const toggle = (editor: LexicalEditor, variant: TypographyBlockVariant) => {
  editor.update(() => {
    const selection = $getSelection()
    if (!$isRangeSelection(selection)) return
    const wasActive = isActive(selection, variant)
    $setBlocksType(selection, () =>
      wasActive ? $createParagraphNode() : $createTypographyBlockNode(variant),
    )
  })
}

const Badge = ({ text }: { text: string }) => (
  <span style={{ display: 'inline-block', minWidth: 20, fontSize: 10, fontWeight: 700, opacity: 0.7 }}>
    {text}
  </span>
)

const subheadingGroup: ToolbarGroup = {
  type: 'dropdown',
  key: 'typographySubheading',
  // "S" for subheading, next to Payload's own heading menu.
  ChildComponent: () => <span style={{ fontSize: 12, fontWeight: 700 }}>S</span>,
  order: 20,
  items: TOOLBAR_VARIANTS.map(({ variant, label }) => ({
    key: `typographyBlock-${variant}`,
    label,
    ChildComponent: () => <Badge text={variant.toUpperCase()} />,
    isActive: ({ selection }) => isActive(selection, variant),
    onSelect: ({ editor }) => toggle(editor, variant),
  })),
}

export const TypographyBlockFeatureClient = createClientFeature({
  nodes: [TypographyBlockNode],
  toolbarFixed: { groups: [subheadingGroup] },
  toolbarInline: { groups: [subheadingGroup] },
  slashMenu: {
    groups: [
      {
        key: 'typography-subheading',
        label: 'Subheadings',
        items: TOOLBAR_VARIANTS.map(({ variant, label }) => ({
          Icon: () => <Badge text={variant.toUpperCase()} />,
          key: `typographyBlock-${variant}`,
          label,
          keywords: ['subheading', variant],
          onSelect: ({ editor }) => toggle(editor, variant),
        })),
      },
    ],
  },
})
