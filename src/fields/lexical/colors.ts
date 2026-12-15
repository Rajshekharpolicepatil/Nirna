/**
 * Text colours an editor can pick in rich text. The ONE list for both sides:
 * - the admin editor (Payload's built-in TextStateFeature) shows `label` and previews `css`;
 * - the website (components/RichText) turns the saved token into `className`.
 *
 * Saved content stores only the token (`"$": { "color": "primary" }`), never a colour value, so a
 * colour can be retuned here later without touching saved content. Keep tokens unique and never
 * rename or remove one that may be in use: old text would lose its colour (it falls back to the
 * normal text colour, nothing breaks).
 *
 * `css` must match the design token behind `className` (src/styles/tokens.css, globals.css): the
 * admin doesn't load the website's CSS, so it needs the value itself.
 * Every colour here is dark enough to read on the white and cream page backgrounds.
 */
export const TEXT_COLORS = {
  primary: { label: 'Village green', className: 'text-primary', css: '#1f5130' },
  brand: { label: 'Dark gold', className: 'text-brand-800', css: 'oklch(0.43 0.082 78.51)' },
  muted: { label: 'Muted grey', className: 'text-ink-muted', css: '#4b5a50' },
  danger: { label: 'Red (warnings)', className: 'text-danger', css: '#a4161a' },
} as const satisfies Record<string, { label: string; className: string; css: string }>

export type TextColorToken = keyof typeof TEXT_COLORS

/** Website class for a saved colour token; undefined for anything not in the list. */
export const textColorClass = (token: unknown): string | undefined =>
  typeof token === 'string' && Object.hasOwn(TEXT_COLORS, token)
    ? TEXT_COLORS[token as TextColorToken].className
    : undefined
