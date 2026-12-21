import { lazy } from 'react'
import { ok, doc, breaks } from '../shared/compat'
import { head } from '../shared/sniffs'
import type { MethodDef } from '../types'

export const games: MethodDef = {
  id: 'games',
  headerId: 23,
  kind: 'transform',
  name: 'Chess games',
  tagline: 'A file of real, legal chess games. Every move carries part of your file.',
  noun: 'a set of chess games',
  receiveHint: 'Drop the .pgn file, or paste the games.',
  output: 'text+file',
  compat: {
    whatsapp: doc('Send games.pgn as a Document.'),
    instagram: breaks('Instagram can’t send files, and the games are too long for a DM.'),
    telegram: ok('Send games.pgn as a file.'),
    email: ok('Attach games.pgn.'),
    discord: ok('Attach games.pgn.'),
    drive: ok('Every byte is kept.'),
  },
  morph: 'board',
  maxVault: 8 * 1024,
  estimate: (v) => ({ outputBytes: (v / 32) * 520, seconds: v / 300 }),
  sniff: (i) => /\[Round "\d+"\]/.test(head(i, 400)),
  loadCodec: () => import('./codec').then((m) => m.codec),
  Animation: lazy(() => import('./Animation')),
}
