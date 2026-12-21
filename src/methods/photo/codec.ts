/**
 * Hidden in a photo: 2 low bits of each R, G, B value carry the data (6 bits per pixel).
 * Output is a lossless PNG. Recompressing it (sending as a "photo") destroys the data.
 */
import { randomBytes } from '../../lib/bytes'
import { MirageError } from '../../lib/errors'
import { decodePng, encodePng } from '../../lib/png'
import { dunes } from '../shared/art'
import { frame, fromSymbols, needed, toSymbols, unframe } from '../shared/frame'
import type { TransformCodec } from '../types'

export const BITS = 2
export const MAX_SIDE = 4096
export const pixelsFor = (vaultBytes: number) => Math.ceil(((vaultBytes + 4) * 8) / (3 * BITS))

/** Size for the built-in cover: 4:3, at least 1600×1200. */
export function defaultSize(vaultBytes: number) {
  const px = Math.max(1600 * 1200, pixelsFor(vaultBytes))
  const h = Math.ceil(Math.sqrt((px * 3) / 4))
  return { width: Math.ceil((h * 4) / 3), height: h }
}

function photoName() {
  const n = (randomBytes(2)[0] * 256 + randomBytes(1)[0]) % 9000 + 1000
  return `IMG_${n}.png`
}

export const codec: TransformCodec = {
  capacity: (o) => {
    const px = o.pixels ? o.pixels.width * o.pixels.height : MAX_SIDE * MAX_SIDE
    return Math.floor((px * 3 * BITS) / 8) - 4
  },
  async encode(vault, o, onProgress) {
    const data = frame(vault)
    let w: number, h: number, rgb: Uint8Array
    if (o.pixels) {
      ;({ width: w, height: h } = o.pixels)
      rgb = new Uint8Array(w * h * 3)
      const src = o.pixels.data
      for (let i = 0, j = 0; i < w * h; i++, j += 4) {
        rgb[i * 3] = src[j]
        rgb[i * 3 + 1] = src[j + 1]
        rgb[i * 3 + 2] = src[j + 2]
      }
    } else {
      ;({ width: w, height: h } = defaultSize(vault.length))
      rgb = dunes(w, h, randomBytes(4).reduce((a, b) => a * 256 + b, 0))
    }
    onProgress?.(0.3)
    const syms = toSymbols(data, BITS)
    if (syms.length > rgb.length) throw new MirageError('too-big', 'This photo is too small to hold the file.')
    const fill = randomBytes(rgb.length - syms.length)
    const mask = (1 << BITS) - 1
    for (let i = 0; i < rgb.length; i++) rgb[i] = (rgb[i] & ~mask) | (i < syms.length ? syms[i] : fill[i - syms.length] & mask)
    onProgress?.(0.5)
    const png = encodePng({ width: w, height: h, channels: 3, data: rgb })
    onProgress?.(1)
    return { files: [{ name: photoName(), type: 'image/png', data: png }], display: { width: w, height: h } }
  },
  async decode(inputs) {
    const f = inputs.find((i) => i.kind === 'file')
    if (!f || f.kind !== 'file') throw new MirageError('not-mirage', 'Drop the photo.')
    const r = decodePng(f.bytes)
    return unframe(readLow(r.data, r.channels, BITS))
  },
}

/** Reads the low bits of R, G, B (skipping alpha), only as far as the stored length says. */
export function readLow(px: Uint8Array, ch: number, bits: number): Uint8Array {
  const mask = (1 << bits) - 1
  const rgbCount = (px.length / ch) * 3
  const at = (k: number) => px[((k / 3) | 0) * ch + (k % 3)] & mask
  const perByte = 8 / bits
  const head = new Uint8Array(4 * perByte)
  for (let k = 0; k < head.length && k < rgbCount; k++) head[k] = at(k)
  const total = needed(fromSymbols(head, bits))
  const count = Math.min(rgbCount, total * perByte)
  const s = new Uint8Array(count)
  for (let k = 0; k < count; k++) s[k] = at(k)
  return fromSymbols(s, bits)
}
