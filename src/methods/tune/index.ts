import { lazy } from 'react'
import { ok, doc, breaks } from '../shared/compat'
import { isMidiInput } from '../shared/sniffs'
import type { MethodDef } from '../types'

export const tune: MethodDef = {
  id: 'tune',
  headerId: 29,
  kind: 'transform',
  name: 'Whole-file melody',
  tagline: 'Small files become a long MIDI tune you can open in any music app.',
  noun: 'a MIDI tune',
  receiveHint: 'Drop the .mid file.',
  output: 'file',
  compat: {
    whatsapp: doc('Send it as a Document.'),
    instagram: breaks('Instagram can’t send files.'),
    telegram: ok('Send it as a file.'),
    email: ok('Attach it.'),
    discord: ok('Attach it.'),
    drive: ok('Every byte is kept.'),
  },
  morph: 'wave',
  maxVault: 32 * 1024,
  estimate: (v) => ({ outputBytes: v * 6, seconds: 0.2 }),
  sniff: isMidiInput,
  loadCodec: () => import('./codec').then((m) => m.codec),
  Animation: lazy(() => import('./Animation')),
}
