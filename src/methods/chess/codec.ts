import { utf8 } from '../../lib/bytes'
import { MirageError } from '../../lib/errors'
import { PACKET_LEN, packetValid } from '../../crypto/keypacket'
import type { KeyCarrierCodec, ReceivedInput } from '../types'
import { bytesToGame, gameToBytes, parsePgn, renderPgn } from './engine'

const HEADERS = { Event: 'Casual game', Site: '?', Date: '????.??.??', Round: '-', White: '?', Black: '?', Result: '*' }

export const codec: KeyCarrierCodec = {
  encode(packet) {
    const moves = bytesToGame(packet)
    const pgn = renderPgn(
      moves.map((m) => m.san),
      HEADERS,
    )
    return { text: pgn.split('\n\n')[1].trim(), files: [{ name: 'game.pgn', type: 'application/x-chess-pgn', data: utf8(pgn) }], display: { moves } }
  },
  decode(input: ReceivedInput) {
    const text = input.kind === 'text' ? input.text : new TextDecoder().decode(input.bytes)
    const games = parsePgn(text)
    if (!games.length || !games[0].sans.length) throw new MirageError('not-mirage', 'That doesn’t look like a chess game. Paste the moves (PGN).')
    const p = gameToBytes(games[0].sans, PACKET_LEN)
    if (!packetValid(p)) throw new MirageError('typo', 'This game doesn’t match a key. A move may have been changed or left out.')
    return p
  },
}
