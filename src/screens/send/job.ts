import { makePacket } from '../../crypto/keypacket'
import { LINK_CARRIER_ID } from '../../crypto/format'
import type { Lock } from '../../crypto/vault'
import { randomBytes } from '../../lib/bytes'
import type { Mode } from '../../data/recommend'
import { shouldCompress } from '../../lib/filetype'
import { cleanBase } from '../../data/disguiseNames'
import { byId } from '../../methods/registry'
import { makeKeyLink } from '../../methods/shared/link'
import type { CarrierOutput, FileMeta, KeyCarrierCodec, MethodDef, OutFile, PlatformId } from '../../methods/types'
import { progressProxy, unwrap, worker } from '../../workers/client'

export type KeyStyle = 'carrier' | 'password' | 'link'

export interface SendConfig {
  file: File
  meta: FileMeta & { head: Uint8Array }
  platforms: PlatformId[]
  mode: Mode
  /** Mode A: the key carrier. Mode B: the transform. */
  methodId: string
  /** Mode B with keyStyle 'carrier': which carrier locks it. */
  lockCarrierId: string
  keyStyle: KeyStyle
  password: string
  note: string
  /** Download name for the disguise, without the extension. */
  outName?: string
  /** The disguise (and cover) the name was picked for, so changing either picks a fresh default. */
  outNameFor?: string
  cover?: File
  coverText?: string
}

export interface Piece {
  id: string
  /** "Locked file", "Key" */
  title: string
  /** "a chess game" */
  what: string
  method?: MethodDef
  /** How it should travel: as an intact file, as text, or as a (compressible) picture. */
  sendAs: 'file' | 'text' | 'image'
  files: OutFile[]
  blob?: Blob
  /** Download name for `blob`. */
  fileName?: string
  text?: string
  channel: PlatformId
}

export interface JobResult {
  pieces: Piece[]
  /** What the animation reveals. */
  animMethod: MethodDef | null
  animOutput: CarrierOutput | null
  vaultBytes: number
  /** The password, so the result screen can remind the sender. */
  password?: string
}

export type Phase = 'kdf' | 'encrypt' | 'encode'

/** Applies the sender's chosen name, keeping the disguise's own extension. */
function rename(files: OutFile[], base?: string): OutFile[] {
  const clean = base ? cleanBase(base) : ''
  if (!clean || files.length !== 1) return files
  const ext = files[0].name.match(/\.[a-z0-9]+$/i)?.[0] ?? ''
  return [{ ...files[0], name: clean + ext }]
}

export async function runJob(c: SendConfig, onProgress: (phase: Phase, f: number) => void): Promise<JobResult> {
  const w = worker()
  const vaultCh = c.platforms[0] ?? 'drive'
  const keyCh = c.platforms[1] ?? vaultCh
  const compress = shouldCompress(c.meta.name, c.meta.category, c.meta.head)
  const meta = { name: c.meta.name, type: c.meta.type, size: c.meta.size, note: c.note.trim() || undefined }

  const carrier = c.keyStyle === 'carrier' ? byId(c.mode === 'secure' ? c.methodId : c.lockCarrierId) : undefined
  let lock: Lock
  let fileKey: Uint8Array | undefined
  if (c.keyStyle === 'password') {
    lock = { kind: 'password', password: c.password }
    onProgress('kdf', 0)
  } else {
    fileKey = randomBytes(32)
    lock = { kind: 'key', fileKey, carrierId: carrier?.headerId ?? LINK_CARRIER_ID }
  }

  const vault = await unwrap(
    w.lock(c.file, meta, lock, compress, progressProxy((f) => onProgress('encrypt', f))),
  )

  const pieces: Piece[] = []
  let animMethod: MethodDef | null = null
  let animOutput: CarrierOutput | null = null

  // Piece 1: the locked file itself, or its disguise.
  if (c.mode === 'secure') {
    pieces.push({ id: 'vault', title: 'Locked file', what: 'a .mirage file', sendAs: 'file', files: [], blob: vault, fileName: `${cleanBase(c.outName ?? '') || 'Locked file'}.mirage`, channel: vaultCh })
  } else {
    const t = byId(c.methodId)!
    onProgress('encode', 0)
    const { prepareAudio, prepareImage } = await import('../../methods/shared/cover')
    const pixels = t.cover === 'image' && c.cover ? await prepareImage(c.cover, vault.size) : undefined
    const audio = t.cover === 'audio' && c.cover ? await prepareAudio(c.cover) : undefined
    const out = await unwrap(w.transformEncode(t.id, vault, { pixels, audio, coverText: t.cover === 'text' ? c.coverText : undefined, fileName: c.meta.name }, progressProxy((f) => onProgress('encode', f))))
    const fin = t.finalize ? await t.finalize(out) : out
    const done = { ...fin, files: rename(fin.files, c.outName) }
    animMethod = t
    animOutput = done
    pieces.push({ id: 'disguise', title: 'Disguised file', what: t.noun, method: t, sendAs: t.output === 'text' ? 'text' : 'file', files: done.files, text: done.text, channel: vaultCh })
  }

  // Piece 2: the key (unless a password is used).
  if (fileKey) {
    const packet = makePacket(fileKey)
    if (carrier) {
      const codec = (await carrier.loadCodec()) as KeyCarrierCodec
      let out = await codec.encode(packet)
      if (carrier.finalize) out = await carrier.finalize(out)
      if (!animMethod) {
        animMethod = carrier
        animOutput = out
      }
      pieces.push({ id: 'key', title: 'Key', what: carrier.noun, method: carrier, sendAs: carrier.id === 'qr' ? 'image' : 'text', files: out.files, text: out.text, channel: keyCh })
    } else {
      const link = makeKeyLink(packet)
      pieces.push({ id: 'key', title: 'Key link', what: 'a link that opens Mirage with the key filled in', sendAs: 'text', files: [], text: link, channel: keyCh })
    }
  }
  onProgress('encode', 1)
  return { pieces, animMethod, animOutput, vaultBytes: vault.size, password: c.keyStyle === 'password' ? c.password : undefined }
}
