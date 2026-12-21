import { lazy } from 'react'
import { TEXT_EVERYWHERE } from '../shared/compat'
import type { MethodDef } from '../types'

const CARD = /(10|[2-9AJQK])[♠♥♦♣]/g

export const cards: MethodDef = {
  id: 'cards',
  headerId: 5,
  kind: 'key-carrier',
  name: 'Deck of cards',
  tagline: 'A shuffled deck, plus 12 cards from a second one. Deal it out or type it.',
  noun: 'a shuffled deck of cards',
  receiveHint: 'Paste the cards, or pick them one by one.',
  output: 'text',
  compat: TEXT_EVERYWHERE,
  morph: 'deck',
  sniff: (i) => i.kind === 'text' && (i.text.replace(/\uFE0F/g, '').match(CARD)?.length ?? 0) >= 40,
  loadCodec: () => import('./codec').then((m) => m.codec),
  Animation: lazy(() => import('./Animation')),
  ReceiverInput: lazy(() => import('./ReceiverInput')),
}
