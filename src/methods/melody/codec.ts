import { packetValid } from '../../crypto/keypacket'
import { MirageError } from '../../lib/errors'
import { decodeFixed, encodeFixed } from '../shared/fixedRadix'
import type { KeyCarrierCodec, ReceivedInput } from '../types'
import { isMidi, parseMidi, renderMidi } from './midi'
import { MIDI, parseNotes, renderNotes, toDigit, toNote, type Note } from './music'
import { isWav, listen, parseWav, renderWav } from './wav'

const decodeDigits = (d: (number | null)[]) => decodeFixed(d, { radix: 64, unit: 'note', render: renderNotes })

function fromNotes(ns: Note[]) {
  return decodeDigits(ns.map(toDigit))
}

/** Decodes other audio formats (m4a, ogg, mp3) with the browser's decoder, when there is one. */
async function decodeCompressed(bytes: Uint8Array): Promise<{ rate: number; samples: Float32Array } | null> {
  if (typeof OfflineAudioContext === 'undefined') return null
  try {
    const ctx = new OfflineAudioContext(1, 1, 22050)
    const buf = await ctx.decodeAudioData(bytes.slice().buffer)
    const ch0 = buf.getChannelData(0)
    return { rate: buf.sampleRate, samples: ch0 }
  } catch {
    return null
  }
}

export const codec: KeyCarrierCodec = {
  encode(packet) {
    const d = encodeFixed(packet, 64)
    const notes = d.map(toNote)
    return {
      text: renderNotes(d),
      files: [
        { name: 'melody.wav', type: 'audio/wav', data: renderWav(notes, packet) },
        { name: 'melody.mid', type: 'audio/midi', data: renderMidi(notes) },
      ],
      display: { notes },
    }
  },
  async decode(input: ReceivedInput) {
    if (input.kind === 'text') return decodeDigits(parseNotes(input.text))
    const b = input.bytes
    if (isMidi(b)) {
      return decodeDigits(
        parseMidi(b).map(({ midi, eighths }) => {
          const p = MIDI.indexOf(midi)
          const l = Math.round(eighths) - 1
          return p < 0 || l < 0 || l > 3 ? null : toDigit({ pitch: p, len: l })
        }),
      )
    }
    let audio: { rate: number; samples: Float32Array } | null = null
    if (isWav(b)) {
      const w = parseWav(b)
      if (w.packet && packetValid(w.packet)) return w.packet
      audio = w
    } else {
      audio = await decodeCompressed(b)
    }
    if (!audio) throw new MirageError('not-mirage', 'Mirage couldn’t read this audio file.')
    const notes = listen(audio.samples, audio.rate)
    if (notes.length < 40 || notes.length > 56) throw new MirageError('not-mirage', 'This doesn’t sound like a Mirage melody.')
    return fromNotes(notes)
  },
}
