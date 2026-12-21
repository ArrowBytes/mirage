/** Figures out what each received thing is: a locked file, a disguise, or a key. */
import { packetKey } from '../../crypto/keypacket'
import { hasMagic, inspectVault, PASSWORD_CARRIER_ID, type VaultInfo } from '../../crypto/format'
import { isMirageError, MirageError } from '../../lib/errors'
import { byHeaderId, keyCarriers, transforms } from '../../methods/registry'
import { hasKeyLink, parseKeyLink } from '../../methods/shared/link'
import type { KeyCarrierCodec, MethodDef, ReceivedInput } from '../../methods/types'
import { progressProxy, unwrap, worker } from '../../workers/client'

export type Detected =
  | { kind: 'vault'; blob: Blob; info: VaultInfo; label: string; carrier?: MethodDef }
  | { kind: 'key'; key: Uint8Array; method: MethodDef | null; label: string }
  | { kind: 'typo'; method: MethodDef; error: MirageError; input: ReceivedInput; label: string }
  | { kind: 'part'; method: MethodDef; input: ReceivedInput; label: string }
  | { kind: 'unknown'; label: string; reason: string }

export async function toInput(f: File): Promise<ReceivedInput> {
  return { kind: 'file', name: f.name, type: f.type, bytes: new Uint8Array(await f.arrayBuffer()) }
}

function vaultDetected(blob: Blob, head: Uint8Array, label: string): Detected {
  const info = inspectVault(head)
  return { kind: 'vault', blob, info, label, carrier: info.carrierId !== PASSWORD_CARRIER_ID ? byHeaderId(info.carrierId) : undefined }
}

export async function detect(input: ReceivedInput, onProgress?: (f: number) => void): Promise<Detected> {
  const label = input.kind === 'file' ? input.name : 'Pasted text'

  if (input.kind === 'file' && hasMagic(input.bytes)) {
    try {
      return vaultDetected(new Blob([input.bytes as BlobPart]), input.bytes.subarray(0, 140), label)
    } catch (e) {
      return { kind: 'unknown', label, reason: isMirageError(e) ? e.message : 'This locked file is damaged.' }
    }
  }

  // Disguised whole files (Mode B).
  for (const t of transforms()) {
    if (!t.sniff(input)) continue
    try {
      const blob = await unwrap(worker().transformDecode(t.id, [input], progressProxy((f) => onProgress?.(f))))
      const head = new Uint8Array(await blob.slice(0, 140).arrayBuffer())
      return vaultDetected(blob, head, `${label} (${t.name.toLowerCase()})`)
    } catch (e) {
      if (isMirageError(e) && e.code === 'missing-piece') return { kind: 'part', method: t, input, label }
      if (isMirageError(e) && e.code === 'not-mirage') continue
      if (isMirageError(e)) return { kind: 'unknown', label, reason: e.message }
    }
  }

  // Keys.
  if (input.kind === 'text' && hasKeyLink(input.text)) {
    try {
      return { kind: 'key', key: packetKey(parseKeyLink(input.text)), method: null, label: 'Key link' }
    } catch (e) {
      return { kind: 'unknown', label: 'Key link', reason: (e as Error).message }
    }
  }
  for (const m of keyCarriers()) {
    if (!m.sniff(input)) continue
    const codec = (await m.loadCodec()) as KeyCarrierCodec
    try {
      const p = await codec.decode(input)
      return { kind: 'key', key: packetKey(p), method: m, label: `Key (${m.name.toLowerCase()})` }
    } catch (e) {
      if (isMirageError(e) && e.code === 'typo') return { kind: 'typo', method: m, error: e, input, label }
    }
  }

  if (input.kind === 'file' && /^image\/(jpeg|heic|webp)/.test(input.type)) {
    return { kind: 'unknown', label, reason: 'This photo looks like a chat app compressed it, which destroys hidden data. Ask your friend to send it again as a Document (WhatsApp: 📎 → Document).' }
  }
  return { kind: 'unknown', label, reason: input.kind === 'text' ? 'Mirage doesn’t recognise this text. Paste it exactly as you got it.' : 'This isn’t something Mirage made, or it was changed on the way.' }
}

export { MirageError }

/** Decodes a disguise that came in several pieces (twin shares) once enough have arrived. */
export async function joinParts(method: MethodDef, inputs: ReceivedInput[], onProgress?: (f: number) => void): Promise<Detected | null> {
  try {
    const blob = await unwrap(worker().transformDecode(method.id, inputs, progressProxy((f) => onProgress?.(f))))
    const head = new Uint8Array(await blob.slice(0, 140).arrayBuffer())
    return vaultDetected(blob, head, `${method.name} (joined)`)
  } catch (e) {
    if (isMirageError(e) && e.code === 'missing-piece') return null
    return { kind: 'unknown', label: method.name, reason: isMirageError(e) ? e.message : 'These pieces don’t fit together.' }
  }
}
