import { lazy } from 'react'
import { TEXT_EVERYWHERE } from '../shared/compat'
import type { MethodDef } from '../types'

export const emoji: MethodDef = {
  id: 'emoji',
  headerId: 2,
  kind: 'key-carrier',
  name: 'Emoji line',
  tagline: '29 emoji that look like a silly message.',
  noun: 'a line of 29 emoji',
  receiveHint: 'Paste the emoji exactly as you got them.',
  output: 'text',
  compat: { ...TEXT_EVERYWHERE, email: { level: 'ok', why: 'Paste it into the message body. Some old mail apps show boxes.' } },
  morph: 'reels',
  sniff: (i) => {
    if (i.kind !== 'text') return false
    const cps = Array.from(i.text.replace(/[\s\uFE0F\u200D]/g, ''))
    return cps.length >= 20 && cps.length <= 40 && cps.every((c) => (c.codePointAt(0) ?? 0) >= 0x1f000)
  },
  loadCodec: () => import('./codec').then((m) => m.codec),
  Animation: lazy(() => import('./Animation')),
  ReceiverInput: lazy(() => import('./ReceiverInput')),
}
