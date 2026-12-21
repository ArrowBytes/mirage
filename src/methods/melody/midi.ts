/** Minimal Standard MIDI File writer/reader for the melody carrier. */
import { GAP, EIGHTH, LENGTHS, MIDI, type Note } from './music'

const PPQ = 480
const EIGHTH_TICKS = PPQ / 2
const GAP_TICKS = Math.round((GAP / EIGHTH) * EIGHTH_TICKS)

function vlq(n: number): number[] {
  const out = [n & 0x7f]
  while ((n >>= 7)) out.unshift((n & 0x7f) | 0x80)
  return out
}

export function renderMidi(notes: Note[]): Uint8Array {
  const ev: number[] = [0, 0xff, 0x51, 3, 0x06, 0x1a, 0x80] // tempo 400000 µs per quarter = 150 bpm
  ev.push(0, 0xc0, 11) // vibraphone
  let rest = 0
  for (const n of notes) {
    const len = LENGTHS[n.len] * EIGHTH_TICKS
    ev.push(...vlq(rest), 0x90, MIDI[n.pitch], 88)
    ev.push(...vlq(len - GAP_TICKS), 0x80, MIDI[n.pitch], 0)
    rest = GAP_TICKS
  }
  ev.push(0, 0xff, 0x2f, 0)
  const head = [0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, PPQ >> 8, PPQ & 255]
  const len = ev.length
  return new Uint8Array([...head, 0x4d, 0x54, 0x72, 0x6b, len >>> 24, (len >> 16) & 255, (len >> 8) & 255, len & 255, ...ev])
}

export const isMidi = (b: Uint8Array) => b.length > 14 && b[0] === 0x4d && b[1] === 0x54 && b[2] === 0x68 && b[3] === 0x64

/** Reads note-ons in order from every track and returns {midi note, length in eighths}. */
export function parseMidi(b: Uint8Array): { midi: number; eighths: number }[] {
  const ppq = ((b[12] << 8) | b[13]) || PPQ
  let o = 8 + ((b[4] << 24) | (b[5] << 16) | (b[6] << 8) | b[7])
  const out: { midi: number; on: number; off: number }[] = []
  while (o + 8 <= b.length) {
    const len = (b[o + 4] << 24) | (b[o + 5] << 16) | (b[o + 6] << 8) | b[o + 7]
    const isTrack = b[o] === 0x4d && b[o + 1] === 0x54 && b[o + 2] === 0x72 && b[o + 3] === 0x6b
    let p = o + 8
    const end = Math.min(b.length, p + len)
    o = p + len
    if (!isTrack) continue
    let t = 0
    let status = 0
    const open = new Map<number, (typeof out)[number]>()
    while (p < end) {
      let d = 0
      let c: number
      do {
        c = b[p++]
        d = (d << 7) | (c & 0x7f)
      } while (c & 0x80 && p < end)
      t += d
      let s = b[p]
      if (s & 0x80) p++
      else s = status
      if (s === 0xff) {
        p++
        let l = 0
        do {
          c = b[p++]
          l = (l << 7) | (c & 0x7f)
        } while (c & 0x80)
        p += l
        continue
      }
      if (s === 0xf0 || s === 0xf7) {
        let l = 0
        do {
          c = b[p++]
          l = (l << 7) | (c & 0x7f)
        } while (c & 0x80)
        p += l
        continue
      }
      status = s
      const type = s & 0xf0
      const a = b[p++]
      const v = type === 0xc0 || type === 0xd0 ? 0 : b[p++]
      if (type === 0x90 && v > 0) {
        const n = { midi: a, on: t, off: t }
        out.push(n)
        open.set(a, n)
      } else if (type === 0x80 || (type === 0x90 && v === 0)) {
        const n = open.get(a)
        if (n) n.off = t
        open.delete(a)
      }
    }
  }
  out.sort((x, y) => x.on - y.on)
  const e = ppq / 2
  return out.map((n, i) => ({ midi: n.midi, eighths: ((out[i + 1]?.on ?? n.off + (GAP_TICKS * ppq) / PPQ) - n.on) / e }))
}
