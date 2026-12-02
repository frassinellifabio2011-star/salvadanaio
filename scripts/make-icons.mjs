// Genera le icone PNG da public/icon.svg. Uso: node scripts/make-icons.mjs
import sharp from 'sharp'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
const svg = await readFile(new URL('../public/icon.svg', import.meta.url))
const out = (n) => fileURLToPath(new URL(`../public/${n}`, import.meta.url))
await sharp(svg).resize(192, 192).png().toFile(out('pwa-192.png'))
await sharp(svg).resize(512, 512).png().toFile(out('pwa-512.png'))
await sharp(svg).resize(180, 180).png().toFile(out('apple-touch-icon.png'))
const inner = await sharp(svg).resize(400, 400).png().toBuffer()
await sharp({ create: { width: 512, height: 512, channels: 4, background: '#13204a' } }).composite([{ input: inner, top: 56, left: 56 }]).png().toFile(out('pwa-maskable-512.png'))
console.log('Icone generate')
