import type { FileMeta } from '../methods/types'

const sig = (b: Uint8Array, at: number, ...bytes: number[]) => bytes.every((x, i) => b[at + i] === x)

/** Sniffs the first bytes; falls back to MIME and extension. */
export function categorize(name: string, mime: string, head: Uint8Array): FileMeta['category'] {
  if (sig(head, 0, 0x89, 0x50, 0x4e, 0x47) || sig(head, 0, 0xff, 0xd8, 0xff) || sig(head, 0, 0x47, 0x49, 0x46) || (sig(head, 0, 0x52, 0x49, 0x46, 0x46) && sig(head, 8, 0x57, 0x45, 0x42, 0x50)))
    return 'image'
  if (sig(head, 0, 0x25, 0x50, 0x44, 0x46)) return 'pdf'
  if (sig(head, 4, 0x66, 0x74, 0x79, 0x70)) {
    const brand = String.fromCharCode(...head.subarray(8, 12))
    if (/^(heic|heix|mif1|avif)/.test(brand)) return 'image'
    if (/^M4A/.test(brand)) return 'audio'
    return 'video'
  }
  if (sig(head, 0, 0x1a, 0x45, 0xdf, 0xa3)) return 'video'
  if (sig(head, 0, 0x52, 0x49, 0x46, 0x46) && sig(head, 8, 0x57, 0x41, 0x56, 0x45)) return 'audio'
  if (sig(head, 0, 0x49, 0x44, 0x33) || sig(head, 0, 0xff, 0xfb) || sig(head, 0, 0x4f, 0x67, 0x67, 0x53) || sig(head, 0, 0x66, 0x4c, 0x61, 0x43)) return 'audio'
  if (sig(head, 0, 0x50, 0x4b, 0x03, 0x04) || sig(head, 0, 0x1f, 0x8b) || sig(head, 0, 0x37, 0x7a, 0xbc, 0xaf)) return 'archive'
  const m = mime.split(';')[0]
  if (m.startsWith('image/')) return 'image'
  if (m.startsWith('video/')) return 'video'
  if (m.startsWith('audio/')) return 'audio'
  if (m === 'application/pdf') return 'pdf'
  if (m.startsWith('text/') || /\.(txt|md|csv|json|xml|html?|js|ts|py|log|ini|ya?ml|rtf|tex)$/i.test(name)) return 'text'
  if (isProbablyText(head)) return 'text'
  return 'other'
}

function isProbablyText(b: Uint8Array): boolean {
  if (b.length === 0) return false
  let bad = 0
  for (const x of b) if (x === 0 || (x < 9 && x !== 0)) bad++
  return bad === 0
}

const PRECOMPRESSED = /\.(jpe?g|png|gif|webp|heic|avif|mp4|mov|m4v|mkv|webm|mp3|m4a|aac|ogg|opus|flac|zip|gz|7z|rar|xz|bz2|zst|pdf|docx|xlsx|pptx|epub|apk|ipa|jar)$/i

/** Compress only when it is likely to help. */
export function shouldCompress(name: string, category: FileMeta['category'], head: Uint8Array): boolean {
  if (PRECOMPRESSED.test(name)) return false
  if (category === 'image' || category === 'video' || category === 'archive' || category === 'pdf') return false
  if (category === 'audio') return /\.(wav|aiff?)$/i.test(name)
  if (category === 'text') return true
  // Unknown binary: compress if the sample has low entropy.
  return entropy(head) < 7.2
}

function entropy(b: Uint8Array): number {
  if (b.length < 64) return 8
  const c = new Array(256).fill(0)
  for (const x of b) c[x]++
  let e = 0
  for (const n of c) if (n) e -= (n / b.length) * Math.log2(n / b.length)
  return e
}

export async function readHead(f: Blob, n = 4096): Promise<Uint8Array> {
  return new Uint8Array(await f.slice(0, n).arrayBuffer())
}

export async function fileMeta(f: File): Promise<FileMeta & { head: Uint8Array }> {
  const head = await readHead(f)
  return { name: f.name, type: f.type || 'application/octet-stream', size: f.size, category: categorize(f.name, f.type, head), head }
}
