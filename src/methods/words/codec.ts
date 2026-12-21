import raw from '../../data/raw/eff_large_wordlist.txt?raw'
import { MirageError } from '../../lib/errors'
import { decodeFixed, encodeFixed } from '../shared/fixedRadix'
import type { KeyCarrierCodec, ReceivedInput } from '../types'

export const WORDS: string[] = raw
  .split('\n')
  .map((l) => l.split('\t')[1]?.trim())
  .filter((w): w is string => !!w)
if (WORDS.length !== 7776) throw new Error('wordlist broken')
const INDEX = new Map(WORDS.map((w, i) => [w, i]))
export const RADIX = WORDS.length

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[\d.,;:!?"'()[\]{}·•|/\\]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
}

export function wordIndex(w: string): number | undefined {
  return INDEX.get(w.toLowerCase())
}

export const codec: KeyCarrierCodec = {
  encode(packet) {
    const words = encodeFixed(packet, RADIX).map((d) => WORDS[d])
    return { text: words.join(' '), files: [], display: { words } }
  },
  decode(input: ReceivedInput) {
    if (input.kind !== 'text') throw new MirageError('not-mirage', 'Paste the words as text.')
    const toks = tokenize(input.text)
    return decodeFixed(
      toks.map((t) => INDEX.get(t) ?? null),
      { radix: RADIX, unit: 'word', render: (d) => d.map((x) => WORDS[x]).join(' ') },
    )
  },
}
