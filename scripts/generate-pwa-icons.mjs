/**
 * Makes the installable-app icons from public/brand/app-icon.svg (the emblem on a cream square).
 * Run again when the official logo replaces the temporary emblem:
 *   node scripts/generate-pwa-icons.mjs
 *
 * Writes public/icons/icon-{192,512}.png, maskable-{192,512}.png (emblem shrunk into the central
 * safe zone, for Android's round and squircle masks), icon-32.png, and public/apple-touch-icon.png.
 */
import { copyFile, mkdir, readFile } from 'node:fs/promises'
import sharp from 'sharp'

const svg = await readFile(new URL('../public/brand/app-icon.svg', import.meta.url))
const out = (name) => new URL(`../public/${name}`, import.meta.url).pathname
const CREAM = { r: 248, g: 243, b: 230, alpha: 1 } // --color-cream

await mkdir(out('icons'), { recursive: true })

/** The emblem at `scale` of `size`, centred on a full cream square. */
async function icon(size, scale, file) {
  const inner = Math.round(size * scale)
  const mark = await sharp(svg, { density: 600 }).resize(inner, inner).png().toBuffer()
  await sharp({ create: { width: size, height: size, channels: 4, background: CREAM } })
    .composite([{ input: mark, gravity: 'center' }])
    .png()
    .toFile(out(file))
}

for (const size of [192, 512]) {
  await icon(size, 0.82, `icons/icon-${size}.png`)
  await icon(size, 0.6, `icons/maskable-${size}.png`)
}
await icon(32, 0.94, 'icons/icon-32.png')
await icon(180, 0.78, 'apple-touch-icon.png')
await copyFile(new URL('../public/brand/app-icon.svg', import.meta.url), out('icons/icon.svg'))
console.log('icons written to public/icons and public/apple-touch-icon.png')
