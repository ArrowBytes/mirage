import { lazy } from 'react'
import { ok, doc, breaks } from '../shared/compat'
import { head } from '../shared/sniffs'
import type { MethodDef } from '../types'

export const fasta: MethodDef = {
  id: 'fasta',
  headerId: 28,
  kind: 'transform',
  name: 'DNA sequence file',
  tagline: 'A genetics file (FASTA) of A, C, G and T. Four letters per byte.',
  noun: 'a DNA sequence file',
  receiveHint: 'Drop the .fasta file.',
  output: 'file',
  compat: {
    whatsapp: doc('Send it as a Document.'),
    instagram: breaks('Instagram can’t send files.'),
    telegram: ok('Send it as a file.'),
    email: ok('Attach it.'),
    discord: ok('Attach it.'),
    drive: ok('Every byte is kept.'),
  },
  morph: 'helix',
  maxVault: 16 * 1024 * 1024,
  estimate: (v) => ({ outputBytes: v * 4.1, seconds: 0.3 + v / 1e7 }),
  sniff: (i) => /^>\S+[^\n]*\n[ACGT]{20}/.test(head(i, 200)),
  loadCodec: () => import('./codec').then((m) => m.codec),
  Animation: lazy(() => import('./Animation')),
}
