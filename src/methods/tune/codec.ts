/** Whole-file melody: the vault as a MIDI tune, 6 bits per note (the Melody key alphabet). */
import { MirageError } from '../../lib/errors'
import { isMidi, parseMidi, renderMidi } from '../melody/midi'
import { MIDI, toNote } from '../melody/music'
import { frame, fromSymbols, toSymbols, unframe } from '../shared/frame'
import type { TransformCodec } from '../types'

export const MAX_VAULT = 32 * 1024
export const notesFor = (vaultBytes: number) => Math.ceil(((vaultBytes + 4) * 8) / 6)

export const codec: TransformCodec = {
  capacity: () => MAX_VAULT,
  async encode(vault) {
    if (vault.length > MAX_VAULT) throw new MirageError('too-big', 'A tune holds files up to 32 KB.')
    const notes = toSymbols(frame(vault), 6).map(toNote)
    return { files: [{ name: 'tune.mid', type: 'audio/midi', data: renderMidi(notes) }], display: { notes: notes.slice(0, 96), count: notes.length } }
  },
  async decode(inputs) {
    const f = inputs.find((i) => i.kind === 'file')
    if (!f || f.kind !== 'file' || !isMidi(f.bytes)) throw new MirageError('not-mirage', 'Not a MIDI file.')
    const syms = parseMidi(f.bytes).map(({ midi, eighths }) => {
      const p = MIDI.indexOf(midi)
      const l = Math.round(eighths) - 1
      if (p < 0 || l < 0 || l > 3) throw new MirageError('not-mirage', 'This tune wasn’t made by Mirage.')
      return (p << 2) | l
    })
    return unframe(fromSymbols(syms, 6))
  },
}
