import { lazy } from 'react'
import { TEXT_EVERYWHERE } from '../shared/compat'
import type { MethodDef } from '../types'

export const cube: MethodDef = {
  id: 'cube',
  headerId: 6,
  kind: 'key-carrier',
  name: 'Rubik’s cube',
  tagline: 'An 81-move scramble, written in standard cube notation.',
  noun: 'a Rubik’s cube scramble',
  receiveHint: 'Paste the moves, or tap them in.',
  output: 'text',
  compat: TEXT_EVERYWHERE,
  morph: 'cube',
  sniff: (i) => {
    if (i.kind !== 'text') return false
    const toks = i.text.trim().split(/\s+/)
    return toks.length >= 60 && toks.length <= 100 && toks.filter((t) => /^[UDLRFBudlrfb][2'’′]?$/.test(t)).length >= toks.length * 0.9
  },
  loadCodec: () => import('./codec').then((m) => m.codec),
  Animation: lazy(() => import('./Animation')),
  ReceiverInput: lazy(() => import('./ReceiverInput')),
}
