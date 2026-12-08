// Generates the PWA icons (PNG) without any image dependencies.
// Usage: node scripts/generate-icons.mjs
import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc32 = (buf) => {
  let c = 0xffffffff
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type), data])
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}
const png = (size, pixel) => {
  const raw = Buffer.alloc((size * 4 + 1) * size)
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = pixel(x, y)
      const o = y * (size * 4 + 1) + 1 + x * 4
      raw[o] = r; raw[o + 1] = g; raw[o + 2] = b; raw[o + 3] = a
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}

const lerp = (a, b, t) => a + (b - a) * t
const inHeart = (u, v) => { const x = u, y = -v; return (x * x + y * y - 1) ** 3 - x * x * y ** 3 <= 0 }

// `heartScale` is the heart's share of the icon; `rounded` draws rounded-square corners (non-maskable icons).
function icon(size, { heartScale, rounded }) {
  const SS = 3
  return png(size, (px, py) => {
    let rs = 0, gs = 0, bs = 0, as = 0
    for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) {
      const x = (px + (sx + 0.5) / SS) / size, y = (py + (sy + 0.5) / SS) / size
      let inside = true
      if (rounded) {
        const r = 0.22, cx = Math.min(Math.max(x, r), 1 - r), cy = Math.min(Math.max(y, r), 1 - r)
        inside = (x - cx) ** 2 + (y - cy) ** 2 <= r * r
      }
      if (!inside) continue
      const t = (x + y) / 2
      let c = [lerp(0x91, 0xd1, t), lerp(0x3d, 0x7a, t), lerp(0x5d, 0x89, t)]
      const u = ((x - 0.5) / heartScale) * 2.6, v = ((y - 0.52) / heartScale) * 2.6
      if (inHeart(u, v)) c = [255, 249, 247]
      rs += c[0]; gs += c[1]; bs += c[2]; as += 255
    }
    const n = SS * SS
    return [Math.round(rs / Math.max(1, as / 255)), Math.round(gs / Math.max(1, as / 255)), Math.round(bs / Math.max(1, as / 255)), Math.round(as / n)]
  })
}

mkdirSync(new URL('../public/icons/', import.meta.url), { recursive: true })
const out = (name, buf) => writeFileSync(new URL(`../public/icons/${name}`, import.meta.url), buf)
out('icon-192.png', icon(192, { heartScale: 0.5, rounded: true }))
out('icon-512.png', icon(512, { heartScale: 0.5, rounded: true }))
out('icon-maskable-512.png', icon(512, { heartScale: 0.36, rounded: false }))
out('apple-touch-icon.png', icon(180, { heartScale: 0.5, rounded: false }))
console.log('Icons written to public/icons')
