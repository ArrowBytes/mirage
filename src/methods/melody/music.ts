/**
 * Melody alphabet: 16 pentatonic pitches × 4 lengths = 64 symbols (6 bits).
 * 48 notes = 288 bits. Pure functions shared by the codec, the audio renderer and the UI.
 */
export const NOTE_COUNT = 48
export const PITCHES = ['C3', 'D3', 'E3', 'G3', 'A3', 'C4', 'D4', 'E4', 'G4', 'A4', 'C5', 'D5', 'E5', 'G5', 'A5', 'C6'] as const
export const MIDI = [48, 50, 52, 55, 57, 60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84]
/** Lengths in eighth notes, with their notation letters: eighth, quarter, dotted quarter, half. */
export const LENGTHS = [1, 2, 3, 4]
export const LENGTH_CODES = ['e', 'q', 'd', 'h'] as const
export const LENGTH_NAMES = ['eighth', 'quarter', 'dotted quarter', 'half']

/** One eighth note lasts this long (150 bpm). */
export const EIGHTH = 0.2
/** Silence at the end of each note, so repeated pitches stay separate. */
export const GAP = 0.04

export interface Note {
  pitch: number
  len: number
}
export const toNote = (d: number): Note => ({ pitch: d >> 2, len: d & 3 })
export const toDigit = (n: Note) => (n.pitch << 2) | n.len
export const freq = (pitch: number) => 440 * 2 ** ((MIDI[pitch] - 69) / 12)
export const noteName = (n: Note) => PITCHES[n.pitch] + LENGTH_CODES[n.len]

export function parseNotes(text: string): (number | null)[] {
  const toks = text.match(/[A-Ga-g][#b]?\d[a-z]?/g) ?? []
  return toks.map((t) => {
    const m = /^([A-Ga-g]\d)([eqdh])$/.exec(t)
    if (!m) return null
    const p = PITCHES.indexOf((m[1][0].toUpperCase() + m[1][1]) as (typeof PITCHES)[number])
    const l = LENGTH_CODES.indexOf(m[2] as (typeof LENGTH_CODES)[number])
    return p < 0 || l < 0 ? null : toDigit({ pitch: p, len: l })
  })
}
export const renderNotes = (d: number[]) => d.map((x) => noteName(toNote(x))).join(' ')
