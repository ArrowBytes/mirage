/**
 * Rubik's cube: the key is an 81-move scramble in standard notation.
 * Canonical sequences only: never the same face twice in a row, and of two
 * opposite faces in a row only the order U→D, L→R, F→B. So after U, L or F
 * there are 15 choices; after D, R or B there are 12; the first move has 18.
 * 18 · 12^80 > 2^288, so 81 moves always hold one key packet.
 */
import { MirageError } from '../../lib/errors'
import { fromMixed, toMixed } from '../shared/mixedRadix'
import type { KeyCarrierCodec, ReceivedInput } from '../types'

export const FACES = ['U', 'D', 'L', 'R', 'F', 'B'] as const
export const TURNS = ['', "'", '2'] as const
export const MOVES = 81

export interface Move {
  face: number
  turn: number
}
const opposite = (f: number) => f ^ 1
/** Faces allowed after `prev` (undefined = first move). */
export function allowed(prev?: number): number[] {
  return [0, 1, 2, 3, 4, 5].filter((f) => prev === undefined || (f !== prev && !(f === opposite(prev) && f < prev)))
}
const radixFor = (prevFace?: number) => allowed(prevFace).length * 3

export const moveName = (m: Move) => FACES[m.face] + TURNS[m.turn]

function digitsToMoves(d: number[]): Move[] {
  const out: Move[] = []
  for (const x of d) {
    const faces = allowed(out.at(-1)?.face)
    out.push({ face: faces[(x / 3) | 0], turn: x % 3 })
  }
  return out
}

/** Returns digits, or the index of the first move that breaks the canonical rules. */
function movesToDigits(ms: Move[]): number[] | number {
  const d: number[] = []
  for (let i = 0; i < ms.length; i++) {
    const k = allowed(ms[i - 1]?.face).indexOf(ms[i].face)
    if (k < 0) return i
    d.push(k * 3 + ms[i].turn)
  }
  return d
}

const radixAtDigits = (_i: number, prev: number[]) => radixFor(prev.length ? digitsToMoves(prev).at(-1)!.face : undefined)

export function parseMoves(text: string): (Move | null)[] {
  const toks = text.replace(/[’‘`´]/g, "'").match(/[A-Za-z]+[2'′]*/g) ?? []
  return toks.map((t) => {
    const m = /^([UDLRFB])(2|'|′)?$/.exec(t.replace(/^([udlrfb])/, (c) => c.toUpperCase()))
    if (!m) return null
    return { face: FACES.indexOf(m[1] as (typeof FACES)[number]), turn: m[2] === '2' ? 2 : m[2] ? 1 : 0 }
  })
}

const render = (ms: Move[]) => ms.map(moveName).join(' ')

function tryMoves(ms: Move[]): Uint8Array | null {
  const d = movesToDigits(ms)
  return typeof d === 'number' ? null : fromMixed(d, ms.map((_, i) => radixFor(ms[i - 1]?.face)))
}

export function decodeMoves(ms: (Move | null)[]): Uint8Array {
  if (ms.length !== MOVES) {
    throw new MirageError('typo', `This scramble needs ${MOVES} moves and has ${ms.length}.`, { position: Math.min(ms.length, MOVES) })
  }
  const bad = ms.findIndex((m) => m === null)
  if (bad >= 0) throw new MirageError('typo', `Move ${bad + 1} isn’t cube notation. Moves look like R, U' or F2.`, { position: bad })
  const xs = ms as Move[]
  const ok = tryMoves(xs)
  if (ok) return ok
  const fixes: { pos: number; ms: Move[] }[] = []
  const broken = movesToDigits(xs)
  const positions = typeof broken === 'number' ? [broken - 1, broken] : [...Array(MOVES).keys()]
  for (const pos of positions) {
    for (let f = 0; f < 6 && fixes.length < 3; f++)
      for (let t = 0; t < 3; t++) {
        if (f === xs[pos].face && t === xs[pos].turn) continue
        const y = xs.slice()
        y[pos] = { face: f, turn: t }
        if (tryMoves(y)) fixes.push({ pos, ms: y })
      }
  }
  for (let i = 0; i + 1 < MOVES && fixes.length < 3; i++) {
    const y = xs.slice()
    ;[y[i], y[i + 1]] = [y[i + 1], y[i]]
    if (tryMoves(y)) fixes.push({ pos: i, ms: y })
  }
  if (fixes.length === 1) throw new MirageError('typo', `There’s a typo near move ${fixes[0].pos + 1}.`, { position: fixes[0].pos, suggestion: render(fixes[0].ms) })
  if (typeof broken === 'number') throw new MirageError('typo', `Move ${broken + 1} can’t follow move ${broken}. Check those two.`, { position: broken })
  throw new MirageError('typo', 'This scramble has more than one mistake. Check each move against what you were sent.')
}

export const codec: KeyCarrierCodec = {
  encode(packet) {
    const moves = digitsToMoves(toMixed(packet, MOVES, radixAtDigits))
    return { text: render(moves), files: [], display: { moves } }
  },
  decode(input: ReceivedInput) {
    if (input.kind !== 'text') throw new MirageError('not-mirage', 'Paste the moves as text.')
    return decodeMoves(parseMoves(input.text))
  },
}
