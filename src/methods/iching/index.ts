import { lazy } from 'react'
import { TEXT_EVERYWHERE } from '../shared/compat'
import type { MethodDef } from '../types'

export const iching: MethodDef = {
  id: 'iching',
  headerId: 8,
  kind: 'key-carrier',
  name: 'I Ching',
  tagline: '48 hexagrams from the Book of Changes.',
  noun: '48 I Ching hexagrams',
  receiveHint: 'Paste the hexagrams, or pick them from the chart.',
  output: 'text',
  compat: {
    ...TEXT_EVERYWHERE,
    email: { level: 'ok', why: 'Paste it into the message body. A few old mail apps show boxes, but the text still copies.' },
  },
  morph: 'ring',
  sniff: (i) => {
    if (i.kind !== 'text') return false
    const hex = Array.from(i.text).filter((c) => (c.codePointAt(0) ?? 0) >= 0x4dc0 && (c.codePointAt(0) ?? 0) <= 0x4dff).length
    return hex >= 30
  },
  loadCodec: () => import('./codec').then((m) => m.codec),
  Animation: lazy(() => import('./Animation')),
  ReceiverInput: lazy(() => import('./ReceiverInput')),
}
