import { lazy } from 'react'
import { TEXT_EVERYWHERE } from '../shared/compat'
import type { MethodDef } from '../types'
import { looksLikePgn } from './sniff'

export const chess: MethodDef = {
  id: 'chess',
  headerId: 4,
  kind: 'key-carrier',
  name: 'Chess game',
  tagline: 'A real game of about 30 moves. Each move is part of the key.',
  noun: 'a chess game',
  receiveHint: 'Paste the moves, or drop the .pgn file.',
  output: 'text+file',
  compat: { ...TEXT_EVERYWHERE, instagram: { level: 'ok', why: 'About 400 characters: fits in one DM.' }, discord: { level: 'ok', why: 'About 400 characters: fits in one message.' } },
  morph: 'board',
  sniff: (i) => (i.kind === 'text' ? looksLikePgn(i.text) && !/\[Round "\d+"\]/.test(i.text) : /\.pgn$/i.test(i.name)),
  loadCodec: () => import('./codec').then((m) => m.codec),
  Animation: lazy(() => import('./Animation')),
}
