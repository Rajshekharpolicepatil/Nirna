import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical'
import { convertLexicalToPlaintext } from '@payloadcms/richtext-lexical/plaintext'
import type { RichTextFieldValidation } from 'payload'

type Options = {
  /** Reject an editor that is empty or only blank paragraphs. */
  required?: boolean
  /** Longest allowed text, counted in characters of plain text (formatting not counted). */
  maxChars?: number
}

/** Visible text of a rich-text value, '' for empty or non-rich-text values. */
export const richTextPlain = (value: unknown): string => {
  if (!value || typeof value !== 'object' || !('root' in value)) return ''
  try {
    return convertLexicalToPlaintext({ data: value as SerializedEditorState })
  } catch {
    return ''
  }
}

/** True when the value holds something besides blank paragraphs (a divider counts). */
export const hasRichContent = (value: unknown): boolean => {
  if (richTextPlain(value).trim()) return true
  const children = (value as { root?: { children?: { type?: string }[] } } | null)?.root?.children
  return Boolean(children?.some((node) => node.type && node.type !== 'paragraph'))
}

/**
 * Validation for a rich-text field. Payload's own `required` accepts an editor that holds a single
 * empty paragraph (what's left after deleting everything), so use this instead:
 *   { name: 'body', type: 'richText', validate: richTextValidate({ required: true }) }
 */
export const richTextValidate =
  ({ required = false, maxChars }: Options): RichTextFieldValidation =>
  (value) => {
    if (required && !hasRichContent(value)) return 'This field is required.'
    if (maxChars) {
      const length = richTextPlain(value).trim().length
      if (length > maxChars) return `Please keep this under ${maxChars} characters (now ${length}).`
    }
    return true
  }
