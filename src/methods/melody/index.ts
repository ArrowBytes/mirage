import { lazy } from 'react'
import { ok, doc } from '../shared/compat'
import type { MethodDef } from '../types'

export const melody: MethodDef = {
  id: 'melody',
  headerId: 7,
  kind: 'key-carrier',
  name: 'Melody',
  tagline: 'A 48-note tune, as a sound file, a MIDI file and written notes.',
  noun: 'a short melody',
  receiveHint: 'Drop the sound or MIDI file, or type the notes.',
  output: 'text+file',
  compat: {
    whatsapp: doc('Send melody.wav as a Document, or paste the notes. A voice-note copy usually still plays back right, but that isn’t guaranteed.'),
    instagram: ok('Paste the written notes. Instagram can’t send the sound file.'),
    telegram: ok('Send the file, or paste the notes.'),
    email: ok('Attach melody.wav, or paste the notes.'),
    discord: ok('Attach the file, or paste the notes.'),
    drive: ok('Every byte is kept.'),
  },
  morph: 'wave',
  sniff: (i) => {
    if (i.kind === 'text') return (i.text.match(/\b[A-G]\d[eqdh]\b/g)?.length ?? 0) >= 40
    const b = i.bytes
    const tag = String.fromCharCode(...b.subarray(0, 4))
    return tag === 'MThd' || tag === 'RIFF' || /^audio\//.test(i.type) || /\.(wav|mid|midi|m4a|mp3|ogg|opus|aac)$/i.test(i.name)
  },
  loadCodec: () => import('./codec').then((m) => m.codec),
  Animation: lazy(() => import('./Animation')),
  ReceiverInput: lazy(() => import('./ReceiverInput')),
}
