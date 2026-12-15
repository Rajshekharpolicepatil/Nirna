import type { CSSProperties } from 'react'

/**
 * Text saved by the old colour / weight / case pickers carries a CSS string on the text node
 * (`style: "color: oklch(…); font-weight: 600"`). New text stores a colour token instead
 * (fields/lexical/colors.ts). This keeps the old text looking the same: only these three
 * properties are read, and React escapes the values.
 */
const ALLOWED = {
  color: 'color',
  'font-weight': 'fontWeight',
  'text-transform': 'textTransform',
} as const

export const legacyTextStyle = (style: unknown): CSSProperties | undefined => {
  if (typeof style !== 'string' || !style.trim()) return undefined
  const out: Record<string, string> = {}
  for (const declaration of style.split(';')) {
    const colon = declaration.indexOf(':')
    if (colon < 0) continue
    const property = declaration.slice(0, colon).trim().toLowerCase()
    const value = declaration.slice(colon + 1).trim()
    if (value && Object.hasOwn(ALLOWED, property)) {
      out[ALLOWED[property as keyof typeof ALLOWED]] = value
    }
  }
  return Object.keys(out).length ? (out as CSSProperties) : undefined
}
