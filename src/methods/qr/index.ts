import { lazy } from 'react'
import { ok } from '../shared/compat'
import type { MethodDef } from '../types'
import { hasKeyLink } from '../shared/link'

export const qr: MethodDef = {
  id: 'qr',
  headerId: 3,
  kind: 'key-carrier',
  name: 'QR code',
  tagline: 'A picture your friend scans with their phone camera.',
  noun: 'a QR code',
  receiveHint: 'Scan it with your camera, or drop a photo or screenshot of it here.',
  output: 'text+file',
  compat: {
    whatsapp: ok('QR codes survive photo compression. Send it as a normal photo.'),
    instagram: ok('QR codes survive Instagram’s compression.'),
    telegram: ok('Send it as a photo.'),
    email: ok('Attach the picture or paste it inline.'),
    discord: ok('Send it as an image.'),
    drive: ok('Share the PNG.'),
  },
  morph: 'grid',
  sniff: (i) => (i.kind === 'text' ? hasKeyLink(i.text) : i.type.startsWith('image/') || /\.(png|jpe?g|webp|heic|gif)$/i.test(i.name)),
  loadCodec: () => import('./codec').then((m) => m.codec),
  Animation: lazy(() => import('./Animation')),
  async finalize(out) {
    const { renderQrPng } = await import('./render')
    const png = await renderQrPng(out.text!)
    return { ...out, files: [{ name: 'key-qr.png', type: 'image/png', data: png }] }
  },
}
