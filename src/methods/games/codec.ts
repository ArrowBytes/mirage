/**
 * Chess games: the framed vault is cut into 32-byte blocks; each block (with a
 * leading 1 so it is never zero) is played out as one legal game. Games are
 * numbered with the Round tag, so their order can be restored.
 */
import { concat, fromUtf8, utf8 } from '../../lib/bytes'
import { MirageError } from '../../lib/errors'
import { bytesToGame, gameToBytes, parsePgn, renderPgn } from '../chess/engine'
import { frame, needed, unframe } from '../shared/frame'
import type { TransformCodec } from '../types'

export const BLOCK = 32
export const MAX_VAULT = 8 * 1024
const NAMES = ['Ivanova', 'Okafor', 'Lindqvist', 'Moreau', 'Tanaka', 'Silva', 'Novak', 'Haddad', 'Kowalski', 'Reyes', 'Byrne', 'Mehta']

export const codec: TransformCodec = {
  capacity: () => MAX_VAULT,
  async encode(vault, _o, onProgress) {
    if (vault.length > MAX_VAULT) throw new MirageError('too-big', 'Chess games hold files up to 8 KB.')
    const data = frame(vault)
    const n = Math.ceil(data.length / BLOCK)
    const games: string[] = []
    let first = ''
    for (let g = 0; g < n; g++) {
      const block = new Uint8Array(BLOCK + 1)
      block[0] = 1
      block.set(data.subarray(g * BLOCK, (g + 1) * BLOCK), 1)
      const sans = bytesToGame(block).map((m) => m.san)
      const pgn = renderPgn(sans, {
        Event: 'Club correspondence',
        Site: '?',
        Date: '????.??.??',
        Round: String(g + 1),
        White: NAMES[(g * 5) % NAMES.length],
        Black: NAMES[(g * 7 + 3) % NAMES.length],
        Result: '*',
      })
      if (g === 0) first = pgn
      games.push(pgn)
      if (g % 4 === 3) onProgress?.(g / n)
    }
    const text = games.join('\n')
    return { text: n <= 2 ? text : undefined, files: [{ name: 'games.pgn', type: 'application/x-chess-pgn', data: utf8(text) }], display: { games: n, first } }
  },
  async decode(inputs, onProgress) {
    const text = inputs.map((i) => (i.kind === 'text' ? i.text : fromUtf8(i.bytes))).join('\n')
    const games = parsePgn(text).filter((g) => g.sans.length)
    if (!games.length) throw new MirageError('not-mirage', 'No chess games here.')
    games.sort((a, b) => Number(a.headers.Round) - Number(b.headers.Round))
    const blocks: Uint8Array[] = []
    let total = Infinity
    for (const [i, g] of games.entries()) {
      let b: Uint8Array
      try {
        b = gameToBytes(g.sans, BLOCK + 1)
      } catch {
        throw new MirageError(i === 0 ? 'not-mirage' : 'damaged', `Game ${i + 1} was changed. Ask your friend to send the games again.`)
      }
      if (b[0] !== 1) throw new MirageError(i === 0 ? 'not-mirage' : 'damaged', `Game ${i + 1} doesn’t belong to this set.`)
      blocks.push(b.subarray(1))
      if (i === 0) total = Math.ceil(needed(b.subarray(1)) / BLOCK)
      if (blocks.length >= total) break
      if (i % 4 === 3) onProgress?.(i / games.length)
    }
    if (blocks.length < total) throw new MirageError('damaged', `Some games are missing: found ${blocks.length} of ${total}.`)
    return unframe(concat(blocks))
  },
}
