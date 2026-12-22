/** Cheap checks for received inputs, without loading any codec. */
import type { ReceivedInput } from '../types'

/** The first `n` characters. File bytes are read one byte per character, so binary
 *  fields (like a WAV's size) can never shift the text that follows them. */
export const head = (i: ReceivedInput, n = 64) => (i.kind === 'text' ? i.text.slice(0, n) : String.fromCharCode(...i.bytes.subarray(0, n)))
export const magic = (i: ReceivedInput, ...bytes: number[]) => i.kind === 'file' && bytes.every((b, k) => i.bytes[k] === b)
export const isPngInput = (i: ReceivedInput) => magic(i, 137, 80, 78, 71)
export const isWavInput = (i: ReceivedInput) => i.kind === 'file' && head(i, 4) === 'RIFF' && head(i, 12).slice(8) === 'WAVE'
export const isMidiInput = (i: ReceivedInput) => i.kind === 'file' && head(i, 4) === 'MThd'
