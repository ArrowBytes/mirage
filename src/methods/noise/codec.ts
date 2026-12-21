/**
 * Noise art: a generated picture whose top 4 bits of each colour value are art
 * and whose low 4 bits are the data (12 bits per pixel). Lossless PNG.
 */
import { randomBytes } from '../../lib/bytes'
import { MirageError } from '../../lib/errors'
import { decodePng, encodePng } from '../../lib/png'
import { readLow } from '../photo/codec'
import { flow } from '../shared/art'
import { frame, toSymbols, unframe } from '../shared/frame'
import type { TransformCodec } from '../types'

const BITS = 4
export const MAX_SIDE = 4096
export const sideFor = (vaultBytes: number) => Math.max(720, Math.ceil(Math.sqrt(((vaultBytes + 4) * 8) / (3 * BITS))))

export const codec: TransformCodec = {
  capacity: () => Math.floor((MAX_SIDE * MAX_SIDE * 3 * BITS) / 8) - 4,
  async encode(vault, _o, onProgress) {
    const data = frame(vault)
    const side = sideFor(vault.length)
    if (side > MAX_SIDE) throw new MirageError('too-big', 'This file is too big for noise art.')
    const rgb = flow(side, side, randomBytes(4).reduce((a, b) => a * 256 + b, 0))
    onProgress?.(0.4)
    const syms = toSymbols(data, BITS)
    const fill = randomBytes(rgb.length)
    for (let i = 0; i < rgb.length; i++) rgb[i] = (rgb[i] & 0xf0) | (i < syms.length ? syms[i] : fill[i] & 15)
    onProgress?.(0.6)
    const png = encodePng({ width: side, height: side, channels: 3, data: rgb })
    onProgress?.(1)
    return { files: [{ name: `noise-${Array.from(randomBytes(2), (b) => b.toString(16).padStart(2, '0')).join('')}.png`, type: 'image/png', data: png }], display: { side } }
  },
  async decode(inputs) {
    const f = inputs.find((i) => i.kind === 'file')
    if (!f || f.kind !== 'file') throw new MirageError('not-mirage', 'Drop the picture.')
    const r = decodePng(f.bytes)
    return unframe(readLow(r.data, r.channels, BITS))
  },
}
