import {
  convertLexicalNodesToHTML,
  createNode,
  createServerFeature,
  type HTMLConverter,
} from '@payloadcms/richtext-lexical'

import { TypographyBlockNode } from './node'
import { isTypographyBlockVariant, type SerializedTypographyBlockNode } from './types'

const ALIGN = new Set(['left', 'center', 'right', 'justify', 'start', 'end'])

/** HTML export (e.g. Payload's lexicalHTML field); keeps the text inside the block. */
export const typographyBlockHTMLConverter: HTMLConverter<SerializedTypographyBlockNode> = {
  converter: async ({ node, parent, ...args }) => {
    const childrenHTML = await convertLexicalNodesToHTML({
      ...args,
      lexicalNodes: node.children,
      parent: { ...node, parent },
    })
    const variant = isTypographyBlockVariant(node.variant) ? node.variant : 's1'
    const style = [
      node.format && ALIGN.has(node.format) ? `text-align: ${node.format};` : '',
      node.indent > 0 ? `padding-inline-start: ${node.indent * 40}px;` : '',
    ]
      .filter(Boolean)
      .join(' ')
    return `<div data-variant="${variant}"${style ? ` style="${style}"` : ''}>${childrenHTML}</div>`
  },
  nodeTypes: ['typographyBlock'],
}

/** Subheading styles in the toolbar ("S" menu) and the "/" menu. */
export const TypographyBlockFeature = createServerFeature({
  key: 'typographyBlock',
  feature: {
    ClientFeature: '@/fields/lexical/typographyBlock/feature.client#TypographyBlockFeatureClient',
    nodes: [
      createNode({
        node: TypographyBlockNode,
        converters: {
          html: typographyBlockHTMLConverter,
        },
      }),
    ],
  },
})
