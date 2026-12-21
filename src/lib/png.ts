/** Minimal PNG (8-bit RGB/RGBA, non-interlaced) encoder and decoder on fflate. Exact, worker-safe. */
import { unzlibSync, zlibSync } from 'fflate'
import { MirageError } from './errors'

const SIG = [137, 80, 78, 71, 13, 10, 26, 10]
let crcTable: Uint32Array | null = null
function crc32(b: Uint8Array, from = 0, to = b.length) {
  if (!crcTable) {
    crcTable = new Uint32Array(256)
    for (let n = 0; n < 256; n++) {
      let c = n
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
      crcTable[n] = c >>> 0
    }
  }
  let c = 0xffffffff
  for (let i = from; i < to; i++) c = crcTable[(c ^ b[i]) & 255] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

export function isPng(b: Uint8Array) {
  return b.length > 8 && SIG.every((x, i) => b[i] === x)
}

export interface Raster {
  width: number
  height: number
  /** 3 (RGB) or 4 (RGBA) */
  channels: 3 | 4
  data: Uint8Array
}

export function encodePng(r: Raster): Uint8Array {
  const { width: w, height: h, channels: ch, data } = r
  const stride = w * ch
  const raw = new Uint8Array((stride + 1) * h)
  for (let y = 0; y < h; y++) {
    const o = y * (stride + 1)
    raw[o] = 1 // Sub filter
    const row = y * stride
    for (let x = 0; x < stride; x++) raw[o + 1 + x] = (data[row + x] - (x >= ch ? data[row + x - ch] : 0)) & 255
  }
  const idat = zlibSync(raw, { level: 6 })
  const ihdr = new Uint8Array(13)
  const v = new DataView(ihdr.buffer)
  v.setUint32(0, w)
  v.setUint32(4, h)
  ihdr.set([8, ch === 4 ? 6 : 2, 0, 0, 0], 8)
  const chunks = [chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', new Uint8Array())]
  const out = new Uint8Array(8 + chunks.reduce((s, c) => s + c.length, 0))
  out.set(SIG)
  let o = 8
  for (const c of chunks) {
    out.set(c, o)
    o += c.length
  }
  return out
}

function chunk(type: string, body: Uint8Array) {
  const c = new Uint8Array(12 + body.length)
  const v = new DataView(c.buffer)
  v.setUint32(0, body.length)
  for (let i = 0; i < 4; i++) c[4 + i] = type.charCodeAt(i)
  c.set(body, 8)
  v.setUint32(8 + body.length, crc32(c, 4, 8 + body.length))
  return c
}

export function decodePng(b: Uint8Array): Raster {
  if (!isPng(b)) throw new MirageError('not-mirage', 'Not a PNG.')
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength)
  let o = 8
  let w = 0, h = 0, depth = 0, type = 0, interlace = 0
  const idat: Uint8Array[] = []
  while (o + 12 <= b.length) {
    const len = v.getUint32(o)
    const t = String.fromCharCode(b[o + 4], b[o + 5], b[o + 6], b[o + 7])
    const body = b.subarray(o + 8, o + 8 + len)
    if (t === 'IHDR') {
      w = v.getUint32(o + 8)
      h = v.getUint32(o + 12)
      depth = b[o + 16]
      type = b[o + 17]
      interlace = b[o + 20]
    } else if (t === 'IDAT') idat.push(body)
    else if (t === 'IEND') break
    o += 12 + len
  }
  if (depth !== 8 || (type !== 2 && type !== 6) || interlace) throw new MirageError('not-mirage', 'This picture isn’t one Mirage made (or it was converted).')
  const ch = type === 6 ? 4 : 3
  // Refuse absurd sizes before inflating anything (decompression bomb guard).
  if (!w || !h || w * h > 8192 * 8192) throw new MirageError('not-mirage', 'This picture is too large.')
  let total = 0
  for (const d of idat) total += d.length
  const z = new Uint8Array(total)
  let p = 0
  for (const d of idat) {
    z.set(d, p)
    p += d.length
  }
  let raw: Uint8Array
  try {
    raw = unzlibSync(z)
  } catch {
    throw new MirageError('damaged', 'This picture is damaged.')
  }
  const stride = w * ch
  if (raw.length < (stride + 1) * h) throw new MirageError('damaged', 'This picture is cut short.')
  const out = new Uint8Array(stride * h)
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)]
    const src = y * (stride + 1) + 1
    const row = y * stride
    const prev = row - stride
    for (let x = 0; x < stride; x++) {
      const a = x >= ch ? out[row + x - ch] : 0
      const up = y > 0 ? out[prev + x] : 0
      const c = y > 0 && x >= ch ? out[prev + x - ch] : 0
      let val = raw[src + x]
      if (f === 1) val += a
      else if (f === 2) val += up
      else if (f === 3) val += (a + up) >> 1
      else if (f === 4) {
        const pp = a + up - c
        const pa = Math.abs(pp - a), pb = Math.abs(pp - up), pc = Math.abs(pp - c)
        val += pa <= pb && pa <= pc ? a : pb <= pc ? up : c
      }
      out[row + x] = val & 255
    }
  }
  return { width: w, height: h, channels: ch, data: out }
}
