/** Minimal Radiance .hdr (RGBE, RLE) decoder → half-float RGBA for a WebGL2 RGBA16F texture. */

export interface HdrImage {
  width: number
  height: number
  /** RGBA half floats */
  data: Uint16Array
}

const f32 = new Float32Array(1)
const u32 = new Uint32Array(f32.buffer)
function toHalf(v: number): number {
  f32[0] = v
  const x = u32[0]
  const sign = (x >>> 16) & 0x8000
  let exp = ((x >>> 23) & 0xff) - 127 + 15
  let mant = x & 0x7fffff
  if (exp <= 0) {
    if (exp < -10) return sign
    mant = (mant | 0x800000) >> (1 - exp)
    return sign | (mant >> 13)
  }
  if (exp >= 31) return sign | 0x7bff // clamp to max half
  return sign | (exp << 10) | (mant >> 13)
}

export function decodeHdr(buf: ArrayBuffer): HdrImage {
  const b = new Uint8Array(buf)
  let pos = 0
  const readLine = () => {
    let s = ''
    while (pos < b.length && b[pos] !== 0x0a) s += String.fromCharCode(b[pos++])
    pos++
    return s
  }
  if (!readLine().startsWith('#?')) throw new Error('not an HDR file')
  for (;;) {
    const l = readLine()
    if (l === '') break
    if (pos >= b.length) throw new Error('bad HDR header')
  }
  const dims = readLine().match(/-Y (\d+) \+X (\d+)/)
  if (!dims) throw new Error('unsupported HDR orientation')
  const height = +dims[1]
  const width = +dims[2]
  const rgbe = new Uint8Array(width * height * 4)
  const line = new Uint8Array(width * 4)
  for (let y = 0; y < height; y++) {
    if (b[pos] !== 2 || b[pos + 1] !== 2 || (b[pos + 2] & 0x80) !== 0) {
      // flat (non-RLE) scanline
      rgbe.set(b.subarray(pos, pos + width * 4), y * width * 4)
      pos += width * 4
      continue
    }
    pos += 4
    for (let c = 0; c < 4; c++) {
      let x = 0
      while (x < width) {
        let count = b[pos++]
        if (count > 128) {
          count -= 128
          const v = b[pos++]
          for (let i = 0; i < count; i++) line[(x++) * 4 + c] = v
        } else {
          for (let i = 0; i < count; i++) line[(x++) * 4 + c] = b[pos++]
        }
      }
    }
    rgbe.set(line, y * width * 4)
  }
  const data = new Uint16Array(width * height * 4)
  for (let i = 0; i < width * height; i++) {
    const e = rgbe[i * 4 + 3]
    const f = e ? Math.pow(2, e - 136) : 0
    data[i * 4] = toHalf(rgbe[i * 4] * f)
    data[i * 4 + 1] = toHalf(rgbe[i * 4 + 1] * f)
    data[i * 4 + 2] = toHalf(rgbe[i * 4 + 2] * f)
    data[i * 4 + 3] = 0x3c00 // 1.0
  }
  return { width, height, data }
}
