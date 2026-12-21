import { lazy } from 'react'
import { TEXT_EVERYWHERE } from '../shared/compat'
import type { MethodDef } from '../types'

export const words: MethodDef = {
  id: 'words',
  headerId: 1,
  kind: 'key-carrier',
  name: 'Word phrase',
  tagline: '23 ordinary words. Easy to read out, write down or text.',
  noun: 'a list of 23 words',
  receiveHint: 'Type or paste the 23 words.',
  output: 'text',
  compat: TEXT_EVERYWHERE,
  morph: 'slab',
  sniff: (i) => {
    if (i.kind !== 'text') return false
    const toks = i.text.toLowerCase().match(/[a-z-]+/g) ?? []
    return toks.length >= 18 && toks.length <= 30 && !/[^\sa-z0-9.,;:\-–—'"()]/i.test(i.text)
  },
  loadCodec: () => import('./codec').then((m) => m.codec),
  Animation: lazy(() => import('./Animation')),
  ReceiverInput: lazy(() => import('./ReceiverInput')),
}
