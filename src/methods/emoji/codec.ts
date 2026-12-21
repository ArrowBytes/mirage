import { EMOJI_1024 } from '../../data/emoji1024'
import { MirageError } from '../../lib/errors'
import { decodeFixed, encodeFixed } from '../shared/fixedRadix'
import type { KeyCarrierCodec, ReceivedInput } from '../types'

export const ALPHABET = Array.from(EMOJI_1024)
const INDEX = new Map(ALPHABET.map((e, i) => [e.codePointAt(0)!, i]))
export const RADIX = 1024

/** Code points that apps add or that carry no data: variation selectors, ZWJ, skin tones, whitespace. */
const IGNORE = (cp: number) =>
  cp === 0xfe0f || cp === 0xfe0e || cp === 0x200d || (cp >= 0x1f3fb && cp <= 0x1f3ff) || cp === 0x20e3 || /\s/.test(String.fromCodePoint(cp))

export function symbols(text: string): (number | null)[] {
  const out: (number | null)[] = []
  for (const ch of text) {
    const cp = ch.codePointAt(0)!
    if (IGNORE(cp)) continue
    out.push(INDEX.get(cp) ?? null)
  }
  return out
}

export function isEmojiKey(text: string): boolean {
  const s = symbols(text)
  return s.length >= 20 && s.filter((x) => x !== null).length / s.length > 0.9
}

export const codec: KeyCarrierCodec = {
  encode(packet) {
    const emoji = encodeFixed(packet, RADIX).map((d) => ALPHABET[d])
    return { text: emoji.join(''), files: [], display: { emoji } }
  },
  decode(input: ReceivedInput) {
    if (input.kind !== 'text') throw new MirageError('not-mirage', 'Paste the emoji as text.')
    return decodeFixed(symbols(input.text), { radix: RADIX, unit: 'emoji', render: (d) => d.map((x) => ALPHABET[x]).join('') })
  },
}
