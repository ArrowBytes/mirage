/**
 * I Ching: 48 hexagrams, 6 bits each = 288 bits. Value v is hexagram number v+1
 * in the traditional King Wen order, which is also Unicode order (U+4DC0 + v).
 */
import { MirageError } from '../../lib/errors'
import { decodeFixed, encodeFixed } from '../shared/fixedRadix'
import type { KeyCarrierCodec, ReceivedInput } from '../types'

export const COUNT = 48
export const BASE = 0x4dc0
export const glyph = (v: number) => String.fromCodePoint(BASE + v)

/** Lines of each hexagram (King Wen order), bottom line first, 1 = solid (yang). */
export const LINES = [
  '111111', '000000', '100010', '010001', '111010', '010111', '010000', '000010',
  '111011', '110111', '111000', '000111', '101111', '111101', '001000', '000100',
  '100110', '011001', '110000', '000011', '100101', '101001', '000001', '100000',
  '100111', '111001', '100001', '011110', '010010', '101101', '001110', '011100',
  '001111', '111100', '000101', '101000', '101011', '110101', '001010', '010100',
  '110001', '100011', '111110', '011111', '000110', '011000', '010110', '011010',
  '101110', '011101', '100100', '001001', '001011', '110100', '101100', '001101',
  '011011', '110110', '010011', '110010', '110011', '001100', '101010', '010101',
]

export const NAMES = [
  'The Creative', 'The Receptive', 'Difficulty at the Beginning', 'Youthful Folly', 'Waiting', 'Conflict', 'The Army', 'Holding Together',
  'Small Taming', 'Treading', 'Peace', 'Standstill', 'Fellowship', 'Great Possession', 'Modesty', 'Enthusiasm',
  'Following', 'Work on the Decayed', 'Approach', 'Contemplation', 'Biting Through', 'Grace', 'Splitting Apart', 'Return',
  'Innocence', 'Great Taming', 'Nourishment', 'Great Exceeding', 'The Abysmal', 'The Clinging', 'Influence', 'Duration',
  'Retreat', 'Great Power', 'Progress', 'Darkening of the Light', 'The Family', 'Opposition', 'Obstruction', 'Deliverance',
  'Decrease', 'Increase', 'Breakthrough', 'Coming to Meet', 'Gathering Together', 'Pushing Upward', 'Oppression', 'The Well',
  'Revolution', 'The Cauldron', 'The Arousing', 'Keeping Still', 'Development', 'The Marrying Maiden', 'Abundance', 'The Wanderer',
  'The Gentle', 'The Joyous', 'Dispersion', 'Limitation', 'Inner Truth', 'Small Exceeding', 'After Completion', 'Before Completion',
]

/** Hexagram characters, or hexagram numbers 1–64 separated by spaces or commas. */
export function parseHexagrams(text: string): (number | null)[] {
  const t = text.trim()
  if (/^[\d\s,;.]+$/.test(t)) {
    return (t.match(/\d+/g) ?? []).map((n) => {
      const v = Number(n) - 1
      return v >= 0 && v < 64 ? v : null
    })
  }
  return Array.from(t.replace(/[\s\uFE0F,]/g, '')).map((c) => {
    const v = (c.codePointAt(0) ?? 0) - BASE
    return v >= 0 && v < 64 ? v : null
  })
}

const render = (d: number[]) => d.map(glyph).join('')

export const codec: KeyCarrierCodec = {
  encode(packet) {
    const hex = encodeFixed(packet, 64)
    return { text: render(hex), files: [], display: { hex } }
  },
  decode(input: ReceivedInput) {
    if (input.kind !== 'text') throw new MirageError('not-mirage', 'Paste the hexagrams as text.')
    return decodeFixed(parseHexagrams(input.text), { radix: 64, unit: 'hexagram', render })
  },
}
