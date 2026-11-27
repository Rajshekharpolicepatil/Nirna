/**
 * Kannada → plain Latin letters, only for building web addresses (slugs) when a record is first
 * saved in Kannada (Stage 3.0, bug B1). A simple, predictable spelling (ಹನುಮಾನ್ ದೇವಸ್ಥಾನ →
 * "hanuman devasthana"), not a scholarly transliteration; editors can always type their own slug.
 * Any other characters pass through unchanged.
 */
const VOWELS: Record<string, string> = {
  'ಅ': 'a', 'ಆ': 'a', 'ಇ': 'i', 'ಈ': 'i', 'ಉ': 'u', 'ಊ': 'u', 'ಋ': 'ru', 'ೠ': 'ru',
  'ಎ': 'e', 'ಏ': 'e', 'ಐ': 'ai', 'ಒ': 'o', 'ಓ': 'o', 'ಔ': 'au',
}
const CONSONANTS: Record<string, string> = {
  'ಕ': 'k', 'ಖ': 'kh', 'ಗ': 'g', 'ಘ': 'gh', 'ಙ': 'n',
  'ಚ': 'ch', 'ಛ': 'chh', 'ಜ': 'j', 'ಝ': 'jh', 'ಞ': 'n',
  'ಟ': 't', 'ಠ': 'th', 'ಡ': 'd', 'ಢ': 'dh', 'ಣ': 'n',
  'ತ': 't', 'ಥ': 'th', 'ದ': 'd', 'ಧ': 'dh', 'ನ': 'n',
  'ಪ': 'p', 'ಫ': 'ph', 'ಬ': 'b', 'ಭ': 'bh', 'ಮ': 'm',
  'ಯ': 'y', 'ರ': 'r', 'ಱ': 'r', 'ಲ': 'l', 'ವ': 'v', 'ಶ': 'sh', 'ಷ': 'sh', 'ಸ': 's', 'ಹ': 'h',
  'ಳ': 'l', 'ೞ': 'l',
}
/** Vowel signs written after a consonant (they replace its built-in "a"). */
const SIGNS: Record<string, string> = {
  'ಾ': 'a', 'ಿ': 'i', 'ೀ': 'i', 'ು': 'u', 'ೂ': 'u', 'ೃ': 'ru', 'ೄ': 'ru',
  'ೆ': 'e', 'ೇ': 'e', 'ೈ': 'ai', 'ೊ': 'o', 'ೋ': 'o', 'ೌ': 'au',
}
const VIRAMA = '್'
const MARKS: Record<string, string> = { 'ಃ': 'h' }
/** Letters before which ಂ sounds as "n" (velar, palatal, retroflex and dental stops). */
const NASAL_N = new Set(Array.from('ಕಖಗಘಚಛಜಝಟಠಡಢತಥದಧನ'))
const DIGITS = '೦೧೨೩೪೫೬೭೮೯'

export function transliterateKannada(text: string): string {
  let out = ''
  const chars = Array.from(text)
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i]!
    const next = chars[i + 1]
    if (CONSONANTS[ch] !== undefined) {
      out += CONSONANTS[ch]
      if (next === VIRAMA) i++ // no vowel after it
      else if (next !== undefined && SIGNS[next] !== undefined) {
        out += SIGNS[next]
        i++
      } else out += 'a'
    } else if (VOWELS[ch] !== undefined) out += VOWELS[ch]
    else if (SIGNS[ch] !== undefined) out += SIGNS[ch]
    else if (ch === 'ಂ') {
      // Anusvara sounds like the nasal of the letter after it: "n" before k/ch/t/d-type letters
      // (ಪಂಚಾಯಿತಿ → panchayiti), "m" before p/b/m and elsewhere (ಸಂಸ್ಕೃತಿ → samskruti).
      out += next !== undefined && NASAL_N.has(next) ? 'n' : 'm'
    } else if (MARKS[ch] !== undefined) out += MARKS[ch]
    else if (ch === VIRAMA) continue
    else if (DIGITS.includes(ch)) out += String(DIGITS.indexOf(ch))
    else out += ch
  }
  return out
}
