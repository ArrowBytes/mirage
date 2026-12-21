/** DNA: 144 bases, 2 bits each = 288 bits, shown in 12 groups of 12. */
import { MirageError } from '../../lib/errors'
import { decodeFixed, encodeFixed } from '../shared/fixedRadix'
import type { KeyCarrierCodec, ReceivedInput } from '../types'

export const BASES = 'ACGT'
export const COUNT = 144
export const pairOf = (b: string) => ({ A: 'T', T: 'A', C: 'G', G: 'C' })[b] ?? '?'

export function render(d: number[]): string {
  const s = d.map((x) => BASES[x]).join('')
  return s.match(/.{1,12}/g)!.join(' ')
}

export function parseBases(text: string): (number | null)[] {
  return Array.from(text.toUpperCase().replace(/[\s\d\-–_.,;:|/]/g, '').replace(/U/g, 'T')).map((c) => {
    const v = BASES.indexOf(c)
    return v < 0 ? null : v
  })
}

export const codec: KeyCarrierCodec = {
  encode(packet) {
    const d = encodeFixed(packet, 4)
    return { text: render(d), files: [], display: { bases: d.map((x) => BASES[x]).join('') } }
  },
  decode(input: ReceivedInput) {
    if (input.kind !== 'text') throw new MirageError('not-mirage', 'Paste the letters as text.')
    return decodeFixed(parseBases(input.text), { radix: 4, unit: 'letter', render })
  },
}
