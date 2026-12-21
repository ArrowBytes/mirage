/**
 * Deck of cards: a full shuffle of deck one (52! ≈ 2^225.6) plus the first 12
 * cards of a second shuffled deck (≈ 2^66.2). Together > 2^288 = one key packet.
 * Lehmer code: digit i picks from the cards still left in that deck.
 */
import { MirageError } from '../../lib/errors'
import { fromMixed, toMixed } from '../shared/mixedRadix'
import type { KeyCarrierCodec, ReceivedInput } from '../types'

export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'] as const
export const SUITS = ['♠', '♥', '♦', '♣'] as const
export const DECK2 = 12
export const TOTAL = 52 + DECK2

/** Card id 0..51 → "A♠". Suit-major, so the order is a fresh deck. */
export const cardName = (c: number) => RANKS[c % 13] + SUITS[(c / 13) | 0]
export const isRed = (c: number) => c >= 13 && c < 39

const radixAt = (i: number) => (i < 52 ? 52 - i : 52 - (i - 52))
const RADICES = Array.from({ length: TOTAL }, (_, i) => radixAt(i))

/** Lehmer digits → cards. */
function digitsToCards(d: number[]): number[] {
  const out: number[] = []
  let left = [...Array(52).keys()]
  d.forEach((x, i) => {
    if (i === 52) left = [...Array(52).keys()]
    out.push(left.splice(x, 1)[0])
  })
  return out
}

function cardsToDigits(cards: number[]): number[] {
  const d: number[] = []
  let left = [...Array(52).keys()]
  cards.forEach((c, i) => {
    if (i === 52) left = [...Array(52).keys()]
    const k = left.indexOf(c)
    d.push(k < 0 ? -1 : k)
    if (k >= 0) left.splice(k, 1)
  })
  return d
}

const SUIT_ALIASES: Record<string, number> = { '♠': 0, s: 0, '♤': 0, '♥': 1, h: 1, '♡': 1, '♦': 2, d: 2, '♢': 2, '♣': 3, c: 3, '♧': 3 }

/** Parses "A♠", "10h", "Td", "qs" → card id, or null. */
export function parseCard(tok: string): number | null {
  const m = /^(10|[2-9]|[atjqk])([♠♥♦♣♤♡♢♧shdc])$/i.exec(tok.replace(/\uFE0F/g, '').trim())
  if (!m) return null
  const r = m[1].toUpperCase() === 'T' ? 9 : RANKS.indexOf(m[1].toUpperCase() as (typeof RANKS)[number])
  const s = SUIT_ALIASES[m[2].toLowerCase()]
  return r < 0 || s === undefined ? null : s * 13 + r
}

export function tokenizeCards(text: string): string[] {
  return (text.replace(/\uFE0F/g, '').match(/(10|[2-9atjqk])\s*[♠♥♦♣♤♡♢♧shdc](?![a-z])/gi) ?? []).map((t) => t.replace(/\s+/g, ''))
}

const render = (cards: number[]) => cards.slice(0, 52).map(cardName).join(' ') + ' / ' + cards.slice(52).map(cardName).join(' ')

export function decodeCards(cards: (number | null)[]): Uint8Array {
  if (cards.length !== TOTAL) {
    throw new MirageError('typo', `This key needs ${TOTAL} cards (a full deck, then ${DECK2} more) and has ${cards.length}.`, { position: Math.min(cards.length, TOTAL) })
  }
  const unknown = cards.findIndex((c) => c === null)
  if (unknown >= 0) throw new MirageError('typo', `Card ${unknown + 1} isn’t a playing card. Write it like A♠, 10♥ or QD.`, { position: unknown })
  const cs = cards as number[]
  const tryCards = (x: number[]) => {
    const d = cardsToDigits(x)
    return d.includes(-1) ? null : fromMixed(d, RADICES)
  }
  const ok = tryCards(cs)
  if (ok) return ok

  // A repeated card inside one deck points straight at the mistake.
  const fixes: { pos: number; cards: number[] }[] = []
  const trySet = (x: number[], pos: number) => {
    if (fixes.length < 3 && tryCards(x)) fixes.push({ pos, cards: x })
  }
  for (const [from, to] of [[0, 52], [52, TOTAL]]) {
    const seen = new Map<number, number>()
    for (let i = from; i < to; i++) {
      const prev = seen.get(cs[i])
      if (prev === undefined) {
        seen.set(cs[i], i)
        continue
      }
      // One of the two copies is wrong: try every card in each place.
      for (const pos of [prev, i]) for (let c = 0; c < 52; c++) trySet(cs.map((x, k) => (k === pos ? c : x)), pos)
    }
  }
  if (!fixes.length) {
    for (let pos = 52; pos < TOTAL; pos++) for (let c = 0; c < 52; c++) if (c !== cs[pos]) trySet(cs.map((x, k) => (k === pos ? c : x)), pos)
    for (let i = 0; i + 1 < TOTAL; i++) {
      if (i === 51) continue
      const x = cs.slice()
      ;[x[i], x[i + 1]] = [x[i + 1], x[i]]
      trySet(x, i)
    }
  }
  if (fixes.length === 1) {
    throw new MirageError('typo', `There’s a mistake near card ${fixes[0].pos + 1}.`, { position: fixes[0].pos, suggestion: render(fixes[0].cards) })
  }
  throw new MirageError('typo', 'These cards don’t make a valid key. Check them one by one against what you were sent.')
}

export const codec: KeyCarrierCodec = {
  encode(packet) {
    const cards = digitsToCards(toMixed(packet, TOTAL, radixAt))
    return { text: render(cards), files: [], display: { cards } }
  },
  decode(input: ReceivedInput) {
    if (input.kind !== 'text') throw new MirageError('not-mirage', 'Paste the cards as text.')
    return decodeCards(tokenizeCards(input.text).map(parseCard))
  },
}
