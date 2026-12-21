/** WAV render/parse for the melody carrier. Pure code, worker-safe. */
import { EIGHTH, freq, GAP, LENGTHS, type Note } from './music'

export const RATE = 22050
const CHUNK_ID = 'mrge'

/** Renders notes to mono 16-bit PCM WAV. A private RIFF chunk keeps the exact key packet too. */
export function renderWav(notes: Note[], packet?: Uint8Array): Uint8Array {
  const total = notes.reduce((s, n) => s + LENGTHS[n.len] * EIGHTH, 0) + 0.5
  const N = Math.ceil(total * RATE)
  const pcm = new Float32Array(N)
  let t = 0
  for (const n of notes) {
    const dur = LENGTHS[n.len] * EIGHTH - GAP
    const f = freq(n.pitch)
    const start = Math.round(t * RATE)
    const len = Math.round(dur * RATE)
    const atk = 0.008 * RATE
    const rel = 0.018 * RATE
    for (let i = 0; i < len; i++) {
      const env = Math.min(1, i / atk, (len - i) / rel) * (0.55 + 0.45 * Math.exp(-i / (0.25 * RATE)))
      const ph = (2 * Math.PI * f * i) / RATE
      pcm[start + i] += 0.32 * env * (Math.sin(ph) + 0.18 * Math.sin(2 * ph) + 0.06 * Math.sin(3 * ph))
    }
    t += LENGTHS[n.len] * EIGHTH
  }
  const extra = packet ? 8 + packet.length + (packet.length & 1) : 0
  const out = new Uint8Array(44 + N * 2 + extra)
  const v = new DataView(out.buffer)
  const str = (o: number, s: string) => [...s].forEach((c, i) => (out[o + i] = c.charCodeAt(0)))
  str(0, 'RIFF')
  v.setUint32(4, out.length - 8, true)
  str(8, 'WAVE')
  str(12, 'fmt ')
  v.setUint32(16, 16, true)
  v.setUint16(20, 1, true)
  v.setUint16(22, 1, true)
  v.setUint32(24, RATE, true)
  v.setUint32(28, RATE * 2, true)
  v.setUint16(32, 2, true)
  v.setUint16(34, 16, true)
  let o = 36
  if (packet) {
    str(o, CHUNK_ID)
    v.setUint32(o + 4, packet.length, true)
    out.set(packet, o + 8)
    o += extra
  }
  str(o, 'data')
  v.setUint32(o + 4, N * 2, true)
  o += 8
  for (let i = 0; i < N; i++) v.setInt16(o + i * 2, Math.max(-1, Math.min(1, pcm[i])) * 32767, true)
  return out
}

export interface ParsedWav {
  rate: number
  samples: Float32Array
  packet?: Uint8Array
}

export function isWav(b: Uint8Array) {
  return b.length > 12 && String.fromCharCode(...b.subarray(0, 4)) === 'RIFF' && String.fromCharCode(...b.subarray(8, 12)) === 'WAVE'
}

/** Parses PCM WAV (8/16/24/32-bit int or 32-bit float, any channels; mixes to mono). */
export function parseWav(b: Uint8Array): ParsedWav {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength)
  let o = 12
  let rate = 0
  let ch = 1
  let bits = 16
  let fmt = 1
  let packet: Uint8Array | undefined
  let samples: Float32Array | undefined
  while (o + 8 <= b.length) {
    const id = String.fromCharCode(...b.subarray(o, o + 4))
    const size = v.getUint32(o + 4, true)
    const body = o + 8
    if (id === 'fmt ') {
      fmt = v.getUint16(body, true)
      ch = v.getUint16(body + 2, true)
      rate = v.getUint32(body + 4, true)
      bits = v.getUint16(body + 14, true)
      if (fmt === 0xfffe) fmt = v.getUint16(body + 24, true)
    } else if (id === CHUNK_ID && size === 36) {
      packet = b.slice(body, body + 36)
    } else if (id === 'data') {
      const bps = bits / 8
      const end = Math.min(b.length, body + size)
      const frames = Math.floor((end - body) / (bps * ch))
      samples = new Float32Array(frames)
      for (let i = 0; i < frames; i++) {
        let s = 0
        for (let c = 0; c < ch; c++) {
          const p = body + (i * ch + c) * bps
          s +=
            fmt === 3 && bits === 32 ? v.getFloat32(p, true)
            : bits === 16 ? v.getInt16(p, true) / 32768
            : bits === 8 ? (b[p] - 128) / 128
            : bits === 24 ? ((b[p] | (b[p + 1] << 8) | (b[p + 2] << 16)) << 8 >> 8) / 8388608
            : v.getInt32(p, true) / 2147483648
        }
        samples[i] = s / ch
      }
    }
    o = body + size + (size & 1)
  }
  if (!samples || !rate) throw new Error('no audio data')
  return { rate, samples, packet }
}

/** Goertzel power at one frequency over a window. */
function power(x: Float32Array, from: number, to: number, f: number, rate: number) {
  const w = (2 * Math.PI * f) / rate
  const c = 2 * Math.cos(w)
  let s1 = 0
  let s2 = 0
  for (let i = from; i < to; i++) {
    const s0 = x[i] + c * s1 - s2
    s2 = s1
    s1 = s0
  }
  return s1 * s1 + s2 * s2 - c * s1 * s2
}

/**
 * Listens to audio and recovers the notes: splits on the short silences between
 * notes, measures each note's length, and finds its pitch with Goertzel filters.
 */
export function listen(samples: Float32Array, rate: number): Note[] {
  const hop = Math.round(rate * 0.005)
  const frames = Math.floor(samples.length / hop)
  const rms = new Float32Array(frames)
  let peak = 0
  for (let f = 0; f < frames; f++) {
    let s = 0
    for (let i = f * hop; i < (f + 1) * hop; i++) s += samples[i] * samples[i]
    rms[f] = Math.sqrt(s / hop)
    peak = Math.max(peak, rms[f])
  }
  const on = (f: number) => rms[f] > peak * 0.12
  const runs: [number, number][] = []
  let f = 0
  while (f < frames) {
    while (f < frames && !on(f)) f++
    if (f >= frames) break
    const a = f
    while (f < frames && on(f)) f++
    if ((f - a) * hop > rate * 0.06) runs.push([a * hop, f * hop])
  }
  const notes: Note[] = []
  runs.forEach(([a, b], i) => {
    const next = runs[i + 1]?.[0] ?? b + GAP * rate
    const eighths = (next - a) / rate / EIGHTH
    const len = Math.max(0, Math.min(3, Math.round(eighths) - 1))
    const m0 = a + Math.round((b - a) * 0.15)
    const m1 = b - Math.round((b - a) * 0.15)
    let best = 0
    let bestP = -1
    for (let p = 0; p < 16; p++) {
      const pw = power(samples, m0, m1, freq(p), rate)
      if (pw > bestP) {
        bestP = pw
        best = p
      }
    }
    notes.push({ pitch: best, len })
  })
  return notes
}
