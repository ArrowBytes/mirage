/** Styled QR (browser only). Dark modules on a light plate so phone cameras read it easily. */
export async function renderQrPng(content: string, size = 1024): Promise<Uint8Array> {
  const { default: QRCodeStyling } = await import('qr-code-styling')
  const qr = new QRCodeStyling({
    width: size,
    height: size,
    type: 'canvas',
    data: content,
    margin: Math.round(size * 0.06),
    qrOptions: { errorCorrectionLevel: 'M' },
    dotsOptions: { type: 'rounded', gradient: { type: 'linear', rotation: 0.6, colorStops: [{ offset: 0, color: '#1a1b20' }, { offset: 1, color: '#3a3d47' }] } },
    cornersSquareOptions: { type: 'extra-rounded', color: '#111216' },
    cornersDotOptions: { type: 'dot', color: '#111216' },
    backgroundOptions: { color: '#eceef2' },
  })
  const blob = (await qr.getRawData('png')) as Blob
  return new Uint8Array(await blob.arrayBuffer())
}

export async function qrMatrix(content: string): Promise<boolean[][]> {
  const { default: qrcode } = await import('qrcode-generator')
  const q = qrcode(0, 'M')
  q.addData(content)
  q.make()
  const n = q.getModuleCount()
  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => q.isDark(r, c)))
}
