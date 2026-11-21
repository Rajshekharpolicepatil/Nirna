/**
 * A path on THIS site that is safe to redirect to: `/`, or a page under `/kn` or `/en` (every preview
 * and exit-preview link has that shape). Anything that a browser could turn into another site is
 * refused: absolute or protocol-relative URLs, backslashes (`/\evil.example` is read as
 * `//evil.example`), control characters and whitespace (`/\t/evil.example`), and encoded forms of
 * those, also when encoded more than once. Returns the path unchanged, or null.
 */
const LOCALISED = /^\/(?:kn|en)(?:[/?#]|$)/
const UNSAFE_CHARACTER = /[\\\u0000-\u001f\u007f\s]/
const UNSAFE_ENCODED = /%(?:5c|2f|00|09|0a|0d|20)/i
const BASE = 'https://site.invalid'

export function safeLocalPath(raw: string | null | undefined): string | null {
  if (!raw || raw.length > 2048) return null
  // Look at the value as given and as it reads after up to three rounds of decoding.
  let value = raw
  for (let round = 0; round < 4; round++) {
    if (UNSAFE_CHARACTER.test(value) || UNSAFE_ENCODED.test(value)) return null
    let decoded: string
    try {
      decoded = decodeURIComponent(value)
    } catch {
      return null
    }
    if (decoded === value) break
    if (round === 3) return null
    value = decoded
  }
  if (raw !== '/' && !LOCALISED.test(raw)) return null
  try {
    if (new URL(raw, BASE).origin !== BASE) return null
  } catch {
    return null
  }
  return raw
}
