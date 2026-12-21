/** DNA FASTA: 2 bits per base, 60 bases per line, under one sequence header. */
import { fromUtf8, randomBytes, utf8 } from '../../lib/bytes'
import { MirageError } from '../../lib/errors'
import { frame, fromSymbols, toSymbols, unframe } from '../shared/frame'
import type { TransformCodec } from '../types'

const BASES = 'ACGT'
export const MAX_VAULT = 16 * 1024 * 1024

export const codec: TransformCodec = {
  capacity: () => MAX_VAULT,
  async encode(vault) {
    const syms = toSymbols(frame(vault), 2)
    let s = ''
    for (const x of syms) s += BASES[x]
    const id = Array.from(randomBytes(3), (b) => b.toString(16).padStart(2, '0')).join('')
    const lines = [`>seq_${id} sample contig, ${s.length} bp`]
    for (let i = 0; i < s.length; i += 60) lines.push(s.slice(i, i + 60))
    return { files: [{ name: `seq_${id}.fasta`, type: 'text/plain', data: utf8(lines.join('\n') + '\n') }], display: { bases: s.length } }
  },
  async decode(inputs) {
    const f = inputs[0]
    const text = f.kind === 'text' ? f.text : fromUtf8(f.bytes)
    if (!text.trimStart().startsWith('>')) throw new MirageError('not-mirage', 'Not a FASTA file.')
    const seq = text
      .split('\n')
      .filter((l) => !l.startsWith('>'))
      .join('')
      .replace(/\s/g, '')
      .toUpperCase()
    const syms = new Uint8Array(seq.length)
    for (let i = 0; i < seq.length; i++) {
      const v = BASES.indexOf(seq[i])
      if (v < 0) throw new MirageError('not-mirage', 'This sequence has letters other than A, C, G, T.')
      syms[i] = v
    }
    return unframe(fromSymbols(syms, 2))
  },
}
