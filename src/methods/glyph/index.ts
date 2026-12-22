import { lazy } from 'react'
import { ok, breaks } from '../shared/compat'
import type { MethodDef } from '../types'

export const glyph: MethodDef = {
  id: 'glyph',
  headerId: 25,
  kind: 'transform',
  name: 'Glyph text',
  tagline: 'Dense text that looks like Chinese characters. Each one holds almost two bytes.',
  noun: 'a block of glyph text',
  receiveHint: 'Copy all the characters and paste them here.',
  output: 'text',
  compat: {
    whatsapp: ok('Long messages are fine.'),
    instagram: ok('Only small files fit in a 1,000-character DM.'),
    telegram: ok('Splits into several messages past 4,096 characters. Paste them back in order.'),
    email: ok('Paste it into the message body.'),
    discord: breaks('Over 2,000 characters needs Nitro. Attach it as a text file instead.'),
    drive: ok('Save it in a text file.'),
  },
  morph: 'grid',
  maxVault: 64 * 1024,
  estimate: (v) => ({ outputBytes: v * 1.7, seconds: 0.2 }),
  sniff: (i) => {
    if (i.kind !== 'text') return false
    const s = i.text.replace(/\s/g, '')
    const hits = Array.from(s).filter((c) => c >= '\u4e00' && c <= '\u8dff').length
    return hits >= 40 && hits >= s.length * 0.95 // the smallest vault is ~45 characters
  },
  loadCodec: () => import('./codec').then((m) => m.codec),
  Animation: lazy(() => import('./Animation')),
}
