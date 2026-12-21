import { lazy } from 'react'
import { EXACT_FILE } from '../shared/compat'
import { magic } from '../shared/sniffs'
import type { MethodDef } from '../types'

export const twin: MethodDef = {
  id: 'twin',
  headerId: 26,
  kind: 'transform',
  name: 'Twin shares',
  tagline: 'Two halves of pure noise. Each half alone means nothing; together they rebuild the file.',
  noun: 'two halves',
  receiveHint: 'Drop both halves.',
  output: 'file',
  compat: EXACT_FILE,
  morph: 'twin',
  estimate: (v) => ({ outputBytes: v * 2, seconds: 0.3 + v / 2e8 }),
  sniff: (i) => magic(i, 0x4d, 0x52, 0x47, 0x54, 0x57, 0x49, 0x4e, 0x31),
  loadCodec: () => import('./codec').then((m) => m.codec),
  Animation: lazy(() => import('./Animation')),
}
