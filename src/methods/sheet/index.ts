import { lazy } from 'react'
import { ok, doc, breaks } from '../shared/compat'
import { head } from '../shared/sniffs'
import type { MethodDef } from '../types'

export const sheet: MethodDef = {
  id: 'sheet',
  headerId: 27,
  kind: 'transform',
  name: 'Expenses spreadsheet',
  tagline: 'A dull expenses sheet that opens in Excel or Sheets. The numbers are your file.',
  noun: 'an expenses spreadsheet',
  receiveHint: 'Drop the .csv file. Don’t re-save it from Excel first.',
  output: 'file',
  compat: {
    whatsapp: doc('Send it as a Document.'),
    instagram: breaks('Instagram can’t send files.'),
    telegram: ok('Send it as a file.'),
    email: ok('Attach it.'),
    discord: ok('Attach it.'),
    drive: ok('Upload the file itself; converting it to a Google Sheet changes it.'),
  },
  morph: 'grid',
  maxVault: 2 * 1024 * 1024,
  estimate: (v) => ({ outputBytes: (v / 7) * 62, seconds: 0.3 + v / 2e6 }),
  sniff: (i) => head(i, 50).startsWith('Date,Description,Category,Amount,Reference'),
  loadCodec: () => import('./codec').then((m) => m.codec),
  Animation: lazy(() => import('./Animation')),
}
