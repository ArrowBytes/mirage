/**
 * Invisible text: each byte becomes one Unicode variation selector (VS1–VS256),
 * which renders as nothing. They are tucked after the first letter of a cover message.
 */
import { MirageError } from '../../lib/errors'
import { frame, unframe } from '../shared/frame'
import type { TransformCodec } from '../types'

export const MAX_VAULT = 16 * 1024
export const DEFAULT_COVER = 'Sounds good, see you then.'
const vs = (b: number) => String.fromCodePoint(b < 16 ? 0xfe00 + b : 0xe0100 + b - 16)

export function extract(text: string): Uint8Array {
  const out: number[] = []
  for (const ch of text) {
    const c = ch.codePointAt(0)!
    if (c >= 0xfe00 && c <= 0xfe0f) out.push(c - 0xfe00)
    else if (c >= 0xe0100 && c <= 0xe01ef) out.push(c - 0xe0100 + 16)
  }
  return new Uint8Array(out)
}

export const codec: TransformCodec = {
  capacity: () => MAX_VAULT,
  async encode(vault, o) {
    if (vault.length > MAX_VAULT) throw new MirageError('too-big', 'Invisible text holds files up to 16 KB.')
    const cover = (o.coverText?.trim() || DEFAULT_COVER).replace(/[\uFE00-\uFE0F]|[\u{E0100}-\u{E01EF}]/gu, '')
    const hidden = Array.from(frame(vault), vs).join('')
    const [first, ...rest] = Array.from(cover)
    return { text: first + hidden + rest.join(''), files: [], display: { cover, hiddenChars: vault.length + 4 } }
  },
  async decode(inputs) {
    const t = inputs.find((i) => i.kind === 'text')
    if (!t || t.kind !== 'text') throw new MirageError('not-mirage', 'Paste the message.')
    return unframe(extract(t.text))
  },
}
