import { lazy } from 'react'
import { EXACT_FILE } from '../shared/compat'
import { isWavInput } from '../shared/sniffs'
import type { MethodDef } from '../types'

export const song: MethodDef = {
  id: 'song',
  headerId: 22,
  kind: 'transform',
  name: 'Hidden in a song',
  tagline: 'A calm ambient track that plays normally. The quietest part of the sound is your file.',
  noun: 'a song',
  receiveHint: 'Drop the song file (.wav), exactly as you got it.',
  output: 'file',
  compat: { ...EXACT_FILE, whatsapp: { level: 'document-only', why: 'Send it as a Document. As audio or a voice note, WhatsApp recompresses it and the hidden file is lost.' } },
  morph: 'wave',
  cover: 'audio',
  maxVault: 4 * 1024 * 1024,
  estimate: (v) => ({ outputBytes: Math.max(12 * 176400, v * 8), seconds: 1 + v / 1e6 }),
  sniff: isWavInput,
  loadCodec: () => import('./codec').then((m) => m.codec),
  Animation: lazy(() => import('./Animation')),
}
