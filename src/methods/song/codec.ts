/**
 * Hidden in a song: a 16-bit stereo WAV whose 2 lowest bits per sample carry the data
 * (about 22 KB per second at 44.1 kHz, roughly 84 dB below the music).
 * The music is a generated ambient piece, or the sender's own audio.
 */
import { randomBytes } from '../../lib/bytes'
import { MirageError } from '../../lib/errors'
import { frame, fromSymbols, needed, toSymbols, unframe } from '../shared/frame'
import type { TransformCodec } from '../types'

const BITS = 2
const RATE = 44100
export const MAX_VAULT = 4 * 1024 * 1024
export const secondsFor = (vaultBytes: number) => Math.max(12, ((vaultBytes + 4) * 8) / BITS / 2 / RATE + 1)

const midiHz = (m: number) => 440 * 2 ** ((m - 69) / 12)
// A calm i–VI–III–VII loop in A minor, voiced low.
const CHORDS = [[45, 52, 57, 60, 64], [41, 48, 53, 57, 60], [48, 55, 60, 64, 67], [43, 50, 55, 59, 62]]

function ambient(frames: number, seed: number): [Float32Array, Float32Array] {
  const L = new Float32Array(frames)
  const R = new Float32Array(frames)
  const bar = 4 * RATE
  const det = 1 + ((seed % 7) + 3) / 2000
  for (let c = 0; c * bar < frames + bar; c++) {
    const notes = CHORDS[(c + seed) % CHORDS.length]
    const from = Math.max(0, c * bar - RATE)
    const to = Math.min(frames, (c + 1) * bar + RATE)
    for (const [k, m] of notes.entries()) {
      const f = midiHz(m)
      const w1 = (2 * Math.PI * f) / RATE
      const w2 = w1 * det
      const pan = 0.3 + 0.4 * (k / (notes.length - 1))
      const amp = 0.05 / (1 + k * 0.15)
      for (let i = from; i < to; i++) {
        const t = (i - (c * bar - RATE)) / (bar + 2 * RATE)
        const env = Math.sin(Math.PI * Math.min(1, Math.max(0, t))) ** 2
        const s = amp * env * (Math.sin(w1 * i) + 0.6 * Math.sin(w2 * i + k) + 0.15 * Math.sin(2 * w1 * i))
        L[i] += s * (1 - pan)
        R[i] += s * pan
      }
    }
  }
  return [L, R]
}

function header(dataBytes: number, rate: number) {
  const h = new Uint8Array(44)
  const v = new DataView(h.buffer)
  const s = (o: number, t: string) => [...t].forEach((c, i) => (h[o + i] = c.charCodeAt(0)))
  s(0, 'RIFF')
  v.setUint32(4, 36 + dataBytes, true)
  s(8, 'WAVE')
  s(12, 'fmt ')
  v.setUint32(16, 16, true)
  v.setUint16(20, 1, true)
  v.setUint16(22, 2, true)
  v.setUint32(24, rate, true)
  v.setUint32(28, rate * 4, true)
  v.setUint16(32, 4, true)
  v.setUint16(34, 16, true)
  s(36, 'data')
  v.setUint32(40, dataBytes, true)
  return h
}

export const codec: TransformCodec = {
  capacity: () => MAX_VAULT,
  async encode(vault, o, onProgress) {
    if (vault.length > MAX_VAULT) throw new MirageError('too-big', 'This file is too big to hide in a song.')
    const syms = toSymbols(frame(vault), BITS)
    const rate = o.audio?.rate ?? RATE
    const frames = Math.max(Math.ceil(syms.length / 2), Math.ceil(secondsFor(vault.length) * rate) - (o.audio ? Math.ceil(rate) : 0))
    let L: Float32Array, R: Float32Array
    if (o.audio) {
      const src = o.audio.channels
      L = new Float32Array(frames)
      R = new Float32Array(frames)
      const n = src[0].length
      for (let i = 0; i < frames; i++) {
        L[i] = src[0][i % n]
        R[i] = (src[1] ?? src[0])[i % n]
      }
    } else {
      ;[L, R] = ambient(frames, randomBytes(1)[0])
    }
    onProgress?.(0.5)
    const pcm = new Uint8Array(frames * 4)
    const v = new DataView(pcm.buffer)
    const fill = randomBytes(frames * 2)
    for (let i = 0; i < frames * 2; i++) {
      const x = (i & 1 ? R : L)[i >> 1]
      let q = Math.round(Math.max(-1, Math.min(1, x)) * 32767)
      q = (q & ~3) | (i < syms.length ? syms[i] : fill[i] & 3)
      v.setInt16(i * 2, Math.max(-32768, Math.min(32767, q)), true)
    }
    onProgress?.(1)
    const wav = new Uint8Array(44 + pcm.length)
    wav.set(header(pcm.length, rate))
    wav.set(pcm, 44)
    return { files: [{ name: o.audio ? 'song.wav' : 'ambient.wav', type: 'audio/wav', data: wav }], display: { seconds: frames / rate } }
  },
  async decode(inputs) {
    const f = inputs.find((i) => i.kind === 'file')
    if (!f || f.kind !== 'file') throw new MirageError('not-mirage', 'Drop the song.')
    const b = f.bytes
    if (String.fromCharCode(...b.subarray(0, 4)) !== 'RIFF') throw new MirageError('not-mirage', 'Not a WAV file.')
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength)
    let o = 12
    let bits = 0
    while (o + 8 <= b.length) {
      const id = String.fromCharCode(...b.subarray(o, o + 4))
      const size = v.getUint32(o + 4, true)
      if (id === 'fmt ') bits = v.getUint16(o + 22, true)
      if (id === 'data') {
        if (bits !== 16) throw new MirageError('not-mirage', 'This song isn’t one Mirage made (or it was converted).')
        const count = Math.floor(Math.min(size, b.length - o - 8) / 2)
        const at = (k: number) => v.getInt16(o + 8 + k * 2, true) & 3
        const head = new Uint8Array(16)
        for (let k = 0; k < 16 && k < count; k++) head[k] = at(k)
        const total = Math.min(count, needed(fromSymbols(head, BITS)) * 4)
        const s = new Uint8Array(total)
        for (let k = 0; k < total; k++) s[k] = at(k)
        return unframe(fromSymbols(s, BITS))
      }
      o += 8 + size + (size & 1)
    }
    throw new MirageError('not-mirage', 'No audio in this file.')
  },
}
