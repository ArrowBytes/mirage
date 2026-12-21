import { lazy } from 'react'
import { EXACT_FILE } from '../shared/compat'
import { isPngInput } from '../shared/sniffs'
import type { MethodDef } from '../types'

export const photo: MethodDef = {
  id: 'photo',
  headerId: 20,
  kind: 'transform',
  name: 'Hidden in a photo',
  tagline: 'Your file hides in the colours of a picture. Use your own photo or a generated one.',
  noun: 'a photo',
  receiveHint: 'Drop the photo, exactly as you got it.',
  output: 'file',
  compat: EXACT_FILE,
  morph: 'slab',
  cover: 'image',
  maxVault: 12 * 1024 * 1024 - 4,
  estimate: (v) => ({ outputBytes: Math.max(3e6, v * 1.4), seconds: 1 + v / 4e6 }),
  sniff: isPngInput,
  loadCodec: () => import('./codec').then((m) => m.codec),
  Animation: lazy(() => import('./Animation')),
}
