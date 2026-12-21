import { lazy } from 'react'
import { EXACT_FILE } from '../shared/compat'
import { isPngInput } from '../shared/sniffs'
import type { MethodDef } from '../types'

export const noise: MethodDef = {
  id: 'noise',
  headerId: 21,
  kind: 'transform',
  name: 'Noise art',
  tagline: 'A one-off piece of generative art. The grain is your file.',
  noun: 'a piece of generative art',
  receiveHint: 'Drop the picture, exactly as you got it.',
  output: 'file',
  compat: EXACT_FILE,
  morph: 'grid',
  maxVault: 24 * 1024 * 1024 - 4,
  estimate: (v) => ({ outputBytes: Math.max(1.5e6, v * 1.6), seconds: 1 + v / 3e6 }),
  sniff: isPngInput,
  loadCodec: () => import('./codec').then((m) => m.codec),
  Animation: lazy(() => import('./Animation')),
}
