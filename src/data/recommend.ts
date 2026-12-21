/**
 * Recommendation engine. All rules of thumb live here, in one place.
 * Input: file meta, chosen platforms (vault channel first, key channel second), mode.
 */
import type { CompatLevel, FileMeta, MethodDef, PlatformId } from '../methods/types'
import { keyCarriers, transforms } from '../methods/registry'
import { PLATFORMS } from './platforms'

export type Mode = 'secure' | 'transform'

export interface Recommendation {
  mode: Mode
  modeReason: string
  method: MethodDef
  reason: string
  alternatives: MethodDef[]
  /** Platform-level warnings (size limits etc). */
  warnings: string[]
}

const MB = 1024 * 1024
export const BIG = 5 * MB
export const SMALL = 200 * 1024

export function recommendMode(meta: FileMeta, platforms: PlatformId[]): { mode: Mode; reason: string } {
  if (meta.category === 'video') return { mode: 'secure', reason: 'Videos are big. A locked file keeps it fast and full quality.' }
  if (meta.size > BIG) return { mode: 'secure', reason: 'Big files lock fastest as a single locked file.' }
  if (platforms.length === 1 && platforms[0] === 'instagram' && meta.size > 20 * 1024)
    return { mode: 'secure', reason: 'Instagram only carries short text, so send the locked file another way and the key on Instagram.' }
  return { mode: 'secure', reason: 'Works for any file, on any app.' }
}

/** Where the key goes: the second platform if they picked two, else the first. */
export function keyChannel(platforms: PlatformId[]): PlatformId {
  return platforms[1] ?? platforms[0] ?? 'drive'
}
export function vaultChannel(platforms: PlatformId[]): PlatformId {
  return platforms[0] ?? 'drive'
}

const rank: Record<CompatLevel, number> = { ok: 0, 'document-only': 1, breaks: 2 }

export function worstCompat(m: MethodDef, platforms: PlatformId[]): CompatLevel {
  let worst: CompatLevel = 'ok'
  for (const p of platforms) if (rank[m.compat[p].level] > rank[worst]) worst = m.compat[p].level
  return worst
}

export function recommendKeyCarrier(platforms: PlatformId[]): { method: MethodDef; reason: string; alternatives: MethodDef[] } {
  const ch = keyChannel(platforms)
  const all = keyCarriers().filter((m) => m.compat[ch].level !== 'breaks')
  const pick = (id: string) => all.find((m) => m.id === id)
  let method: MethodDef | undefined
  let reason = ''
  switch (ch) {
    case 'instagram':
      method = pick('emoji') ?? pick('words')
      reason = 'A short line of emoji looks like any other DM.'
      break
    case 'discord':
    case 'telegram':
    case 'whatsapp':
      method = pick('chess')
      reason = 'A chess game is plain text, so the chat app can’t damage it.'
      break
    case 'email':
      method = pick('words')
      reason = '23 words paste cleanly into any email.'
      break
    default:
      method = pick('qr')
      reason = 'A QR code opens on your friend’s phone with one scan.'
  }
  method ??= all[0]
  const order = ['chess', 'words', 'emoji', 'qr', 'cards', 'melody', 'cube', 'iching', 'dna']
  const alternatives = all
    .filter((m) => m !== method)
    .sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))
    .slice(0, 2)
  return { method, reason, alternatives }
}

export interface TransformPick {
  method: MethodDef
  reason: string
  alternatives: MethodDef[]
}

/** Best transform for this file and platform, honouring capacity and recompression. */
export function recommendTransform(meta: FileMeta, platforms: PlatformId[], vaultBytes: number): TransformPick | null {
  const ch = vaultChannel(platforms)
  const usable = transforms().filter((m) => m.compat[ch].level !== 'breaks' && (m.maxVault ?? Infinity) >= vaultBytes && (m.accepts?.(meta).ok ?? true))
  if (!usable.length) return null
  const pick = (...ids: string[]) => ids.map((id) => usable.find((m) => m.id === id)).find(Boolean)
  let method: MethodDef | undefined
  let reason = ''
  const textOnly = !PLATFORMS[ch].documents
  if (textOnly) {
    method = pick('glyph', 'invisible', 'games')
    reason = 'Instagram only carries text, so the file becomes text.'
  } else if (meta.category === 'image') {
    method = pick('photo', 'noise')
    reason = PLATFORMS[ch].recompresses ? 'Hidden inside a photo. Send it as a Document so it stays intact.' : 'Hidden inside a normal-looking photo.'
  } else if (meta.category === 'audio') {
    method = pick('song', 'melody')
    reason = 'Hidden inside a song that plays normally.'
  } else if (vaultBytes <= SMALL) {
    method = pick('games', 'invisible', 'glyph')
    reason = 'Small files fit in a few chess games of plain text.'
  } else {
    method = pick('noise', 'photo', 'song')
    reason = 'Turned into a piece of generative art.'
  }
  method ??= usable[0]
  const alternatives = usable.filter((m) => m !== method).slice(0, 2)
  return { method, reason, alternatives }
}

export function platformWarnings(vaultBytes: number, platforms: PlatformId[]): string[] {
  const out: string[] = []
  const ch = vaultChannel(platforms)
  const p = PLATFORMS[ch]
  if (!p.documents) out.push(`${p.name} can’t send files intact. Send the locked file another way: WhatsApp as Document, email or Drive.`)
  else if (vaultBytes > p.maxFile)
    out.push(`This is too big for ${p.name} (limit about ${Math.round(p.maxFile / MB)} MB). Use Drive or Telegram for the locked file.`)
  return out
}
