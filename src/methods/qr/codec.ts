import { MirageError } from '../../lib/errors'
import { makeKeyLink, parseKeyLink } from '../shared/link'
import type { KeyCarrierCodec, ReceivedInput } from '../types'

/** Reads a QR code from an image file (browser only). */
async function readQrFromImage(bytes: Uint8Array, type: string): Promise<string | null> {
  const { default: jsQR } = await import('jsqr')
  const bmp = await createImageBitmap(new Blob([bytes as BlobPart], { type: type || 'image/png' }))
  // Try a few scales: phone photos are big, screenshots are small.
  for (const maxSide of [1200, 800, 1800, 500]) {
    const s = Math.min(1, maxSide / Math.max(bmp.width, bmp.height))
    const w = Math.max(1, Math.round(bmp.width * s))
    const h = Math.max(1, Math.round(bmp.height * s))
    const canvas = new OffscreenCanvas(w, h)
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!
    ctx.drawImage(bmp, 0, 0, w, h)
    const img = ctx.getImageData(0, 0, w, h)
    const res = jsQR(img.data, w, h, { inversionAttempts: 'attemptBoth' })
    if (res?.data) return res.data
  }
  return null
}

export const codec: KeyCarrierCodec = {
  encode(packet) {
    const link = makeKeyLink(packet)
    // The styled PNG is rendered in the UI (qr-code-styling needs a DOM); the content is the link.
    return { text: link, files: [], display: { link } }
  },
  async decode(input: ReceivedInput) {
    if (input.kind === 'text') return parseKeyLink(input.text)
    const content = await readQrFromImage(input.bytes, input.type)
    if (!content) throw new MirageError('not-mirage', 'No QR code found in that picture. Try a sharper, closer photo.')
    return parseKeyLink(content)
  },
}
