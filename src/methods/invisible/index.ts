import { lazy } from 'react'
import { ok, breaks } from '../shared/compat'
import type { MethodDef } from '../types'

const careful = 'Most chat apps keep invisible characters, but not all. Check it arrived by unlocking a test first.'
export const invisible: MethodDef = {
  id: 'invisible',
  headerId: 24,
  kind: 'transform',
  name: 'Invisible text',
  tagline: 'A normal-looking message. Your file rides along in characters nobody can see.',
  noun: 'an ordinary-looking message',
  receiveHint: 'Copy the whole message and paste it here.',
  output: 'text',
  compat: {
    whatsapp: ok(careful),
    instagram: ok('Only small files fit in a 1,000-character DM. ' + careful),
    telegram: ok(careful),
    email: ok('Paste it as plain text. ' + careful),
    discord: breaks('Discord’s 2,000-character limit counts the invisible characters, so only tiny files fit.'),
    drive: ok('Save it in a text file.'),
  },
  morph: 'drop',
  cover: 'text',
  maxVault: 16 * 1024,
  estimate: (v) => ({ outputBytes: v * 4, seconds: 0.2 }),
  sniff: (i) => i.kind === 'text' && (i.text.match(/[\uFE00-\uFE0F]|[\u{E0100}-\u{E01EF}]/gu)?.length ?? 0) > 50,
  loadCodec: () => import('./codec').then((m) => m.codec),
  Animation: lazy(() => import('./Animation')),
}
