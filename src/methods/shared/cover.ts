/** Page-side cover preparation: decodes the sender's photo or audio for a transform. */
import { MirageError } from '../../lib/errors'

const MAX_SIDE = 4096

/** Decodes a photo to RGBA, scaled so it can hold `vaultBytes` at 6 bits per pixel. */
export async function prepareImage(file: File, vaultBytes: number) {
  let bmp: ImageBitmap
  try {
    bmp = await createImageBitmap(file)
  } catch {
    throw new MirageError('unsupported', 'This browser can’t open that photo. Try a JPEG or PNG.')
  }
  const need = Math.ceil(((vaultBytes + 4) * 8) / 6)
  let s = Math.max(1, Math.sqrt(need / (bmp.width * bmp.height)))
  s = Math.min(s, MAX_SIDE / Math.max(bmp.width, bmp.height))
  if (Math.max(bmp.width, bmp.height) > MAX_SIDE) s = MAX_SIDE / Math.max(bmp.width, bmp.height)
  const w = Math.max(1, Math.round(bmp.width * s))
  const h = Math.max(1, Math.round(bmp.height * s))
  if (w * h * 6 < (vaultBytes + 4) * 8) throw new MirageError('too-big', 'This file is too big to hide in a photo. Try Noise art or Send securely.')
  const canvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h })
  const ctx = canvas.getContext('2d') as OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D
  ctx.drawImage(bmp, 0, 0, w, h)
  bmp.close()
  const img = ctx.getImageData(0, 0, w, h)
  return { width: w, height: h, data: new Uint8Array(img.data.buffer) }
}

/** Decodes the sender's audio to stereo float samples at 44.1 kHz. */
export async function prepareAudio(file: File) {
  try {
    const ctx = new OfflineAudioContext(2, 44100, 44100)
    const buf = await ctx.decodeAudioData(await file.arrayBuffer())
    const channels = [buf.getChannelData(0), buf.numberOfChannels > 1 ? buf.getChannelData(1) : buf.getChannelData(0)]
    return { rate: buf.sampleRate, channels }
  } catch {
    throw new MirageError('unsupported', 'This browser can’t open that audio file. Try an MP3 or WAV.')
  }
}
