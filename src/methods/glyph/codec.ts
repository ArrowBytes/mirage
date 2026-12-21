/** Glyph text: 14 bits per character, drawn from the CJK Unified Ideographs block (U+4E00 onward). */
import { MirageError } from '../../lib/errors'
import { frame, fromSymbols, toSymbols, unframe } from '../shared/frame'
import type { TransformCodec } from '../types'

const BITS = 14
const BASE = 0x4e00
export const MAX_VAULT = 64 * 1024
export const charsFor = (vaultBytes: number) => Math.ceil(((vaultBytes + 4) * 8) / BITS)

export const codec: TransformCodec = {
  capacity: () => MAX_VAULT,
  async encode(vault) {
    if (vault.length > MAX_VAULT) throw new MirageError('too-big', 'Glyph text holds files up to 64 KB.')
    const text = toSymbols(frame(vault), BITS)
      .map((s) => String.fromCodePoint(BASE + s))
      .join('')
    return { text, files: [], display: { chars: text.length } }
  },
  async decode(inputs) {
    const t = inputs.find((i) => i.kind === 'text')
    if (!t || t.kind !== 'text') throw new MirageError('not-mirage', 'Paste the text.')
    const syms: number[] = []
    for (const ch of t.text) {
      const v = ch.codePointAt(0)! - BASE
      if (v >= 0 && v < 1 << BITS) syms.push(v)
    }
    return unframe(fromSymbols(syms, BITS))
  },
}
