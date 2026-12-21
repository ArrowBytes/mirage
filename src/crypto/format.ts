import { MirageError } from '../lib/errors'
/**
 * Mirage vault header (format v1). See FORMAT.md.
 *
 *  off  len  field
 *    0    6  magic "MIRAGE"
 *    6    1  version (1)
 *    7    1  flags   bit0 = password-protected
 *    8    1  key carrier id (which method holds the key; 0 = link/raw, 255 = password)
 *    9    1  log2(chunk size)  (16 → 64 KiB)
 *   10   16  salt (HKDF salt for header/payload keys)
 *  [password only]
 *   26    4  argon2id memory KiB (u32 LE)
 *   30    1  argon2id iterations
 *   31    1  argon2id parallelism
 *   32   16  argon2id salt
 *   48   24  wrap nonce
 *   72   48  wrapped file key (XChaCha20-Poly1305: 32 + 16 tag)
 *  then 32  HMAC-SHA256(header key, all bytes above)
 */

export const MAGIC = new Uint8Array([0x4d, 0x49, 0x52, 0x41, 0x47, 0x45]) // "MIRAGE"
export const VERSION = 1
export const FLAG_PASSWORD = 1
export const FIXED_LEN = 26
export const PASSWORD_EXT_LEN = 94
export const MAC_LEN = 32
export const TAG_LEN = 16
export const DEFAULT_CHUNK_LOG = 16

export const ARGON2_DEFAULTS = { memoryKiB: 64 * 1024, iterations: 3, parallelism: 1 } as const

export interface KdfParams {
  memoryKiB: number
  iterations: number
  parallelism: number
  salt: Uint8Array
  wrapNonce: Uint8Array
  wrapped: Uint8Array
}

export interface Header {
  version: number
  flags: number
  carrierId: number
  chunkLog: number
  salt: Uint8Array
  kdf?: KdfParams
  /** All header bytes before the MAC (the MAC input). */
  macInput: Uint8Array
  mac: Uint8Array
  /** Total header length including MAC. */
  length: number
}

export function headerLength(flags: number): number {
  return FIXED_LEN + (flags & FLAG_PASSWORD ? PASSWORD_EXT_LEN : 0) + MAC_LEN
}

export function hasMagic(b: Uint8Array): boolean {
  if (b.length < MAGIC.length) return false
  for (let i = 0; i < MAGIC.length; i++) if (b[i] !== MAGIC[i]) return false
  return true
}

/** Builds header bytes without the MAC. */
export function buildHeaderBody(h: { flags: number; carrierId: number; chunkLog: number; salt: Uint8Array; kdf?: KdfParams }): Uint8Array {
  const out = new Uint8Array(FIXED_LEN + (h.kdf ? PASSWORD_EXT_LEN : 0))
  out.set(MAGIC, 0)
  out[6] = VERSION
  out[7] = h.flags
  out[8] = h.carrierId
  out[9] = h.chunkLog
  out.set(h.salt, 10)
  if (h.kdf) {
    const dv = new DataView(out.buffer)
    dv.setUint32(26, h.kdf.memoryKiB, true)
    out[30] = h.kdf.iterations
    out[31] = h.kdf.parallelism
    out.set(h.kdf.salt, 32)
    out.set(h.kdf.wrapNonce, 48)
    out.set(h.kdf.wrapped, 72)
  }
  return out
}

export type ParseResult =
  | { ok: true; header: Header }
  | { ok: false; reason: 'short' | 'not-mirage' | 'unsupported' }

export function parseHeader(b: Uint8Array): ParseResult {
  if (b.length < FIXED_LEN) return hasMagic(b) || b.length < MAGIC.length ? { ok: false, reason: 'short' } : { ok: false, reason: 'not-mirage' }
  if (!hasMagic(b)) return { ok: false, reason: 'not-mirage' }
  const version = b[6]
  if (version !== VERSION) return { ok: false, reason: 'unsupported' }
  const flags = b[7]
  if (flags & ~FLAG_PASSWORD) return { ok: false, reason: 'unsupported' }
  const chunkLog = b[9]
  if (chunkLog < 10 || chunkLog > 24) return { ok: false, reason: 'unsupported' }
  const length = headerLength(flags)
  if (b.length < length) return { ok: false, reason: 'short' }
  const bodyLen = length - MAC_LEN
  const header: Header = {
    version,
    flags,
    carrierId: b[8],
    chunkLog,
    salt: b.slice(10, 26),
    macInput: b.slice(0, bodyLen),
    mac: b.slice(bodyLen, length),
    length,
  }
  if (flags & FLAG_PASSWORD) {
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength)
    header.kdf = {
      memoryKiB: dv.getUint32(26, true),
      iterations: b[30],
      parallelism: b[31],
      salt: b.slice(32, 48),
      wrapNonce: b.slice(48, 72),
      wrapped: b.slice(72, 120),
    }
    // Refuse absurd KDF params (DoS guard): ≤ 1 GiB, ≤ 16 passes.
    const k = header.kdf
    if (k.memoryKiB < 8 * 1024 || k.memoryKiB > 1024 * 1024 || k.iterations < 1 || k.iterations > 16 || k.parallelism < 1 || k.parallelism > 8) {
      return { ok: false, reason: 'unsupported' }
    }
  }
  return { ok: true, header }
}

/** STREAM nonce: 15 zero bytes ‖ 8-byte big-endian counter ‖ last flag. */
export function chunkNonce(counter: number, last: boolean): Uint8Array {
  const n = new Uint8Array(24)
  const dv = new DataView(n.buffer)
  dv.setBigUint64(15, BigInt(counter), false)
  n[23] = last ? 1 : 0
  return n
}

export const PASSWORD_CARRIER_ID = 255
export const LINK_CARRIER_ID = 0

export interface VaultInfo {
  carrierId: number
  password: boolean
  headerLength: number
}

/** Reads just the header (no key needed). */
export function inspectVault(firstBytes: Uint8Array): VaultInfo {
  const b = firstBytes
  if (b.length >= 6 && !hasMagic(b)) throw new MirageError('not-mirage', 'This is not a Mirage locked file.')
  if (b.length < FIXED_LEN) throw new MirageError(hasMagic(b) ? 'damaged' : 'not-mirage', hasMagic(b) ? 'This locked file is cut short.' : 'This is not a Mirage locked file.')
  if (b[6] !== VERSION || b[7] & ~FLAG_PASSWORD) throw new MirageError('unsupported', 'This was made by a newer version of Mirage.')
  return { carrierId: b[8], password: !!(b[7] & FLAG_PASSWORD), headerLength: headerLength(b[7]) }
}

