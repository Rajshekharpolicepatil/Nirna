import type {
  DOMExportOutput,
  EditorConfig,
  LexicalNode,
  LexicalUpdateJSON,
  ParagraphNode,
  RangeSelection,
} from '@payloadcms/richtext-lexical/lexical'
import {
  $applyNodeReplacement,
  $createParagraphNode,
  ElementNode,
} from '@payloadcms/richtext-lexical/lexical'

import {
  isTypographyBlockVariant,
  type SerializedTypographyBlockNode,
  type TypographyBlockVariant,
} from './types'

/**
 * Approximate look in the admin editor (the website's Tailwind classes aren't loaded there).
 * Subheadings are larger and semibold, labels small, displays very large.
 */
const ADMIN_STYLE: Record<string, string> = {
  s: 'font-size: 1.2em; font-weight: 600;',
  l: 'font-size: 0.9em; font-weight: 500;',
  d: 'font-size: 1.8em; font-weight: 600;',
}

/** A block of text in one of the design's type styles (subheading, label, display). */
export class TypographyBlockNode extends ElementNode {
  __variant: TypographyBlockVariant

  constructor(variant: TypographyBlockVariant = 's1', key?: string) {
    super(key)
    this.__variant = variant
  }

  static getType(): string {
    return 'typographyBlock'
  }

  static clone(node: TypographyBlockNode): TypographyBlockNode {
    return new TypographyBlockNode(node.__variant, node.__key)
  }

  getVariant(): TypographyBlockVariant {
    return this.getLatest().__variant
  }

  setVariant(variant: TypographyBlockVariant): this {
    const writable = this.getWritable()
    writable.__variant = variant
    return writable
  }

  createDOM(_config: EditorConfig): HTMLElement {
    const element = document.createElement('div')
    element.setAttribute('data-typography-variant', this.__variant)
    element.setAttribute('style', ADMIN_STYLE[this.__variant[0]] ?? '')
    return element
  }

  updateDOM(prevNode: TypographyBlockNode, dom: HTMLElement): boolean {
    if (prevNode.__variant !== this.__variant) {
      dom.setAttribute('data-typography-variant', this.__variant)
      dom.setAttribute('style', ADMIN_STYLE[this.__variant[0]] ?? '')
    }
    return false
  }

  exportDOM(): DOMExportOutput {
    const element = document.createElement('div')
    element.setAttribute('data-typography-variant', this.__variant)
    return { element }
  }

  static importJSON(serializedNode: SerializedTypographyBlockNode): TypographyBlockNode {
    const variant = isTypographyBlockVariant(serializedNode.variant) ? serializedNode.variant : 's1'
    // updateFromJSON keeps alignment, indent and direction (the reference dropped them).
    return $createTypographyBlockNode(variant).updateFromJSON(serializedNode)
  }

  updateFromJSON(serializedNode: LexicalUpdateJSON<SerializedTypographyBlockNode>): this {
    return super.updateFromJSON(serializedNode)
  }

  exportJSON(): SerializedTypographyBlockNode {
    return {
      ...super.exportJSON(),
      type: 'typographyBlock',
      variant: this.getVariant(),
      version: 1,
    }
  }

  /** Enter at the end of a subheading continues with a normal paragraph. */
  insertNewAfter(_selection?: RangeSelection, restoreSelection = true): ParagraphNode {
    const paragraph = $createParagraphNode()
    paragraph.setDirection(this.getDirection())
    this.insertAfter(paragraph, restoreSelection)
    return paragraph
  }

  /** Backspace at the start turns it back into a normal paragraph. */
  collapseAtStart(): boolean {
    const paragraph = $createParagraphNode()
    this.getChildren().forEach((child) => paragraph.append(child))
    this.replace(paragraph)
    return true
  }
}

export function $createTypographyBlockNode(variant: TypographyBlockVariant): TypographyBlockNode {
  return $applyNodeReplacement(new TypographyBlockNode(variant))
}

export function $isTypographyBlockNode(
  node: LexicalNode | null | undefined,
): node is TypographyBlockNode {
  return node instanceof TypographyBlockNode
}
