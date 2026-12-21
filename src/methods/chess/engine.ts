/**
 * Bits ↔ chess moves. At each position the legal moves are sorted by UCI string and
 * moves that would end the game are dropped; the data picks one by index (mixed radix).
 * Sorting by UCI makes the format independent of chess.js's internal move order.
 */
import { Chess, type Move } from 'chess.js'
import { RadixReader, RadixWriter } from '../../lib/bigint'
import { MirageError } from '../../lib/errors'

const uci = (m: Move) => m.from + m.to + (m.promotion ?? '')

export function candidates(game: Chess): Move[] {
  const all = game.moves({ verbose: true }).sort((a, b) => (uci(a) < uci(b) ? -1 : uci(a) > uci(b) ? 1 : 0))
  const keep: Move[] = []
  for (const m of all) {
    game.move({ from: m.from, to: m.to, promotion: m.promotion })
    const over = game.isGameOver()
    game.undo()
    if (!over) keep.push(m)
  }
  return keep
}

export interface PlayedMove {
  san: string
  from: string
  to: string
  captured?: string
  promotion?: string
  flags: string
  color: 'w' | 'b'
  piece: string
  check: boolean
  fenAfter: string
}

/** Encodes bytes as one game. Returns the moves (SAN plus details for the animation). */
export function bytesToGame(data: Uint8Array): PlayedMove[] {
  const game = new Chess()
  const r = new RadixReader(data)
  const played: PlayedMove[] = []
  while (!r.done) {
    const c = candidates(game)
    if (c.length === 0) throw new Error('dead position') // practically impossible; callers regenerate the key
    const m = c[r.next(c.length)]
    const done = game.move({ from: m.from, to: m.to, promotion: m.promotion })
    played.push({ san: done.san, from: done.from, to: done.to, captured: done.captured, promotion: done.promotion, flags: done.flags, color: done.color, piece: done.piece, check: game.isCheck(), fenAfter: game.fen() })
  }
  return played
}

/** Decodes a list of SAN moves back to bytes. Throws a typo error naming the bad move. */
export function gameToBytes(sans: string[], len: number): Uint8Array {
  const game = new Chess()
  const w = new RadixWriter()
  sans.forEach((san, i) => {
    const c = candidates(game)
    let played: Move
    try {
      played = game.move(san)
    } catch {
      throw new MirageError('typo', `Move ${moveLabel(i)} (“${san}”) isn’t legal here. Check that move.`, { position: i })
    }
    const idx = c.findIndex((m) => uci(m) === uci(played))
    if (idx < 0) throw new MirageError('typo', `Move ${moveLabel(i)} doesn’t match this key. Check that move.`, { position: i })
    w.push(idx, c.length)
  })
  try {
    return w.bytes(len)
  } catch {
    throw new MirageError('typo', 'This game has extra moves. Check the end of it.', { position: sans.length - 1 })
  }
}

export function moveLabel(ply: number): string {
  return `${Math.floor(ply / 2) + 1}${ply % 2 ? '…' : '.'}`
}

export function renderPgn(sans: string[], headers: Record<string, string>): string {
  const head = Object.entries(headers)
    .map(([k, v]) => `[${k} "${v}"]`)
    .join('\n')
  let body = ''
  let line = ''
  sans.forEach((s, i) => {
    const tok = (i % 2 === 0 ? `${i / 2 + 1}. ` : '') + s
    if ((line + ' ' + tok).length > 78) {
      body += line.trim() + '\n'
      line = ''
    }
    line += ' ' + tok
  })
  line += ' *'
  body += line.trim()
  return `${head}\n\n${body}\n`
}

export interface ParsedPgn {
  headers: Record<string, string>
  sans: string[]
}

/** Splits text into games and their SAN moves (ignores comments, NAGs, move numbers, results). */
export function parsePgn(text: string): ParsedPgn[] {
  const games: ParsedPgn[] = []
  let cur: ParsedPgn | null = null
  let inMoves = false
  for (const rawLine of text.replace(/\r/g, '').split('\n')) {
    const line = rawLine.trim()
    const h = line.match(/^\[(\w+)\s+"(.*)"\]$/)
    if (h) {
      if (!cur || inMoves) {
        cur = { headers: {}, sans: [] }
        games.push(cur)
        inMoves = false
      }
      cur.headers[h[1]] = h[2]
      continue
    }
    if (!line) continue
    if (!cur) {
      cur = { headers: {}, sans: [] }
      games.push(cur)
    }
    inMoves = true
    const cleaned = line.replace(/\{[^}]*\}/g, ' ').replace(/\([^)]*\)/g, ' ').replace(/\$\d+/g, ' ')
    for (let tok of cleaned.split(/\s+/)) {
      tok = tok.replace(/^\d+\.(\.\.)?/, '').replace(/[!?]+$/, '')
      if (!tok || tok === '*' || tok === '1-0' || tok === '0-1' || tok === '1/2-1/2' || /^\d+\.*$/.test(tok) || tok === '…') continue
      cur.sans.push(tok.replace(/^0-0-0/, 'O-O-O').replace(/^0-0/, 'O-O'))
    }
  }
  return games.filter((g) => g.sans.length > 0 || Object.keys(g.headers).length > 0)
}

export { looksLikePgn } from './sniff'
