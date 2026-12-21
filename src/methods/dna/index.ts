import { lazy } from 'react'
import { TEXT_EVERYWHERE } from '../shared/compat'
import type { MethodDef } from '../types'

export const dna: MethodDef = {
  id: 'dna',
  headerId: 9,
  kind: 'key-carrier',
  name: 'DNA strand',
  tagline: '144 letters of A, C, G and T, like a short gene.',
  noun: 'a strand of 144 DNA letters',
  receiveHint: 'Paste the letters, or tap them in.',
  output: 'text',
  compat: TEXT_EVERYWHERE,
  morph: 'helix',
  sniff: (i) => {
    if (i.kind !== 'text') return false
    const s = i.text.replace(/[\s\d\-–_.,;:|/]/g, '')
    return s.length >= 120 && s.length <= 170 && /^[ACGTUacgtu]+$/.test(s)
  },
  loadCodec: () => import('./codec').then((m) => m.codec),
  Animation: lazy(() => import('./Animation')),
  ReceiverInput: lazy(() => import('./ReceiverInput')),
}
