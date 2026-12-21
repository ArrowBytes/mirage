/**
 * The .mirage vault: streaming XChaCha20-Poly1305 (STREAM construction), see FORMAT.md.
 * Pure TS, runs in workers and Node tests.
 */
import { xchacha20poly1305 } from '@noble/ciphers/chacha.js'
import { hkdf } from '@noble/hashes/hkdf.js'
import { hmac } from '@noble/hashes/hmac.js'
import { sha256 } from '@noble/hashes/sha2.js'
import { Deflate, Inflate } from 'fflate'
import { argon2id } from 'hash-wasm'
import { equalCT, fromUtf8, randomBytes, readU32le, u32le, utf8 } from '../lib/bytes'
import { MirageError } from '../lib/errors'
import { ByteQueue, chunksOf } from '../lib/queue'
import {
  ARGON2_DEFAULTS,
  buildHeaderBody,
  chunkNonce,
  DEFAULT_CHUNK_LOG,
  FIXED_LEN,
  FLAG_PASSWORD,
  hasMagic,
  VERSION,
  type Header,
  headerLength,
  type KdfParams,
  MAC_LEN,
  parseHeader,
  TAG_LEN,
} from './format'

export const PASSWORD_CARRIER_ID = 255
export const LINK_CARRIER_ID = 0

export interface VaultMeta {
  name: string
  type: string
  size: number
  note?: string
}

export interface StoredMeta extends VaultMeta {
  v: 1
  /** 1 = content is deflate-compressed */
  z?: 1
}

export type Lock =
  | { kind: 'key'; fileKey: Uint8Array; carrierId: number }
  | { kind: 'password'; password: string; argon?: { memoryKiB: number; iterations: number; parallelism: number } }

export type Unlock = { fileKey: Uint8Array } | { password: string }

export type Progress = (fraction: number) => void

const enc = (s: string) => utf8(s)
const INFO_HEADER = enc('mirage/v1/header')
const INFO_PAYLOAD = enc('mirage/v1/payload')

export function normalizePassword(pw: string): string {
  return pw.normalize('NFKC').trim()
}

async function deriveKek(password: string, salt: Uint8Array, p: { memoryKiB: number; iterations: number; parallelism: number }): Promise<Uint8Array> {
  return argon2id({
    password: utf8(normalizePassword(password)),
    salt,
    iterations: p.iterations,
    parallelism: p.parallelism,
    memorySize: p.memoryKiB,
    hashLength: 32,
    outputType: 'binary',
  })
}

function subkeys(fileKey: Uint8Array, salt: Uint8Array) {
  return {
    headerKey: hkdf(sha256, fileKey, salt, INFO_HEADER, 32),
    payloadKey: hkdf(sha256, fileKey, salt, INFO_PAYLOAD, 32),
  }
}

export function newFileKey(): Uint8Array {
  return randomBytes(32)
}

/** Encrypts `input` into vault parts (header first). Concatenate or wrap in a Blob. */
export async function encryptVault(
  input: Blob | Uint8Array,
  meta: VaultMeta,
  lock: Lock,
  opts: { compress?: boolean; chunkLog?: number; onProgress?: Progress } = {},
): Promise<Uint8Array[]> {
  const chunkLog = opts.chunkLog ?? DEFAULT_CHUNK_LOG
  const C = 1 << chunkLog
  const salt = randomBytes(16)
  let fileKey: Uint8Array
  let kdf: KdfParams | undefined
  let carrierId: number
  if (lock.kind === 'key') {
    if (lock.fileKey.length !== 32) throw new Error('file key must be 32 bytes')
    fileKey = lock.fileKey
    carrierId = lock.carrierId
  } else {
    fileKey = newFileKey()
    carrierId = PASSWORD_CARRIER_ID
    const p = lock.argon ?? ARGON2_DEFAULTS
    const kdfSalt = randomBytes(16)
    const kek = await deriveKek(lock.password, kdfSalt, p)
    const wrapNonce = randomBytes(24)
    const wrapped = xchacha20poly1305(kek, wrapNonce).encrypt(fileKey)
    kdf = { ...p, salt: kdfSalt, wrapNonce, wrapped }
  }
  const flags = kdf ? FLAG_PASSWORD : 0
  const { headerKey, payloadKey } = subkeys(fileKey, salt)
  const body = buildHeaderBody({ flags, carrierId, chunkLog, salt, kdf })
  const mac = hmac(sha256, headerKey, body)
  const out: Uint8Array[] = [body, mac]

  const q = new ByteQueue()
  let counter = 0
  const sealFull = () => {
    while (q.length > C) {
      const pt = q.take(C)
      out.push(xchacha20poly1305(payloadKey, chunkNonce(counter++, false)).encrypt(pt))
    }
  }

  const stored: StoredMeta = { v: 1, name: meta.name, type: meta.type, size: meta.size }
  if (meta.note) stored.note = meta.note
  if (opts.compress) stored.z = 1
  const metaBytes = utf8(JSON.stringify(stored))
  q.push(u32le(metaBytes.length))
  q.push(metaBytes)

  const total = input instanceof Uint8Array ? input.length : input.size
  let read = 0
  let deflate: Deflate | undefined
  if (opts.compress) {
    deflate = new Deflate({ level: 6 })
    deflate.ondata = (chunk) => {
      q.push(chunk)
    }
  }
  for await (const piece of chunksOf(input)) {
    read += piece.length
    if (deflate) deflate.push(piece, false)
    else q.push(piece)
    sealFull()
    opts.onProgress?.(total ? read / total : 1)
  }
  if (deflate) deflate.push(new Uint8Array(0), true)
  sealFull()
  // Final chunk (may be empty only if there is no content at all — never, meta is always present).
  out.push(xchacha20poly1305(payloadKey, chunkNonce(counter++, true)).encrypt(q.takeAll()))
  if (read !== total) throw new Error('input changed while reading')
  opts.onProgress?.(1)
  return out
}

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

export interface OpenedVault {
  meta: StoredMeta
  parts: Uint8Array[]
}

async function resolveFileKey(h: Header, unlock: Unlock): Promise<Uint8Array> {
  if (h.kdf) {
    if (!('password' in unlock)) throw new MirageError('missing-piece', 'This file is locked with a password.')
    const kek = await deriveKek(unlock.password, h.kdf.salt, h.kdf)
    try {
      return xchacha20poly1305(kek, h.kdf.wrapNonce).decrypt(h.kdf.wrapped)
    } catch {
      throw new MirageError('wrong-key', 'That password doesn’t open this file.')
    }
  }
  if (!('fileKey' in unlock)) throw new MirageError('missing-piece', 'This file needs its key.')
  return unlock.fileKey
}

export async function decryptVault(input: Blob | Uint8Array, unlock: Unlock, opts: { onProgress?: Progress } = {}): Promise<OpenedVault> {
  const total = input instanceof Uint8Array ? input.length : input.size
  const q = new ByteQueue()
  const it = chunksOf(input)
  let read = 0
  let eof = false
  const fill = async (need: number) => {
    while (q.length < need && !eof) {
      const r = await it.next()
      if (r.done) eof = true
      else {
        q.push(r.value)
        read += r.value.length
      }
    }
  }

  await fill(FIXED_LEN)
  const first = q.peek(FIXED_LEN)
  const info = inspectVault(first.length >= FIXED_LEN ? first : q.peek(q.length)) // throws on bad magic
  await fill(info.headerLength)
  if (q.length < info.headerLength) throw new MirageError('damaged', 'This locked file is cut short.')
  const parsed = parseHeader(q.take(info.headerLength))
  if (!parsed.ok) throw new MirageError('damaged', 'This locked file is damaged.')
  const h = parsed.header
  const fileKey = await resolveFileKey(h, unlock)
  const { headerKey, payloadKey } = subkeys(fileKey, h.salt)
  if (!equalCT(hmac(sha256, headerKey, h.macInput), h.mac)) {
    throw h.kdf
      ? new MirageError('damaged', 'This locked file is damaged.')
      : new MirageError('wrong-key', 'That key doesn’t open this file.')
  }

  const C = 1 << h.chunkLog
  const CT = C + TAG_LEN
  let counter = 0
  let sawLast = false

  // Plaintext side: meta first, then content (optionally inflated).
  const pq = new ByteQueue()
  let meta: StoredMeta | undefined
  let metaLen = -1
  const parts: Uint8Array[] = []
  let inflate: Inflate | undefined
  let outLen = 0
  const emit = (b: Uint8Array) => {
    if (b.length) {
      parts.push(b)
      outLen += b.length
    }
  }
  const onPlain = (pt: Uint8Array) => {
    if (meta) {
      if (inflate) inflate.push(pt, false)
      else emit(pt)
      return
    }
    pq.push(pt)
    if (metaLen < 0 && pq.length >= 4) {
      metaLen = readU32le(pq.take(4), 0)
      if (metaLen > 1 << 20) throw new MirageError('damaged', 'This locked file is damaged.')
    }
    if (metaLen >= 0 && pq.length >= metaLen) {
      try {
        meta = JSON.parse(fromUtf8(pq.take(metaLen))) as StoredMeta
      } catch {
        throw new MirageError('damaged', 'This locked file is damaged.')
      }
      if (meta.v !== 1) throw new MirageError('unsupported', 'This was made by a newer version of Mirage.')
      if (meta.z) {
        inflate = new Inflate()
        inflate.ondata = (chunk) => emit(chunk)
      }
      const rest = pq.takeAll()
      if (rest.length) onPlain(rest)
    }
  }

  const open = (ct: Uint8Array, last: boolean) => {
    try {
      return xchacha20poly1305(payloadKey, chunkNonce(counter++, last)).decrypt(ct)
    } catch {
      throw new MirageError('damaged', last ? 'This locked file is incomplete or damaged.' : 'This locked file is damaged.')
    }
  }

  for (;;) {
    await fill(CT + 1)
    if (q.length > CT) {
      onPlain(open(q.take(CT), false))
      opts.onProgress?.(total ? read / total : 1)
      continue
    }
    // EOF reached: what remains is the final chunk.
    if (q.length < TAG_LEN) throw new MirageError('damaged', 'This locked file is incomplete.')
    onPlain(open(q.takeAll(), true))
    sawLast = true
    break
  }
  if (!sawLast || !meta) throw new MirageError('damaged', 'This locked file is incomplete.')
  if (inflate) {
    try {
      inflate.push(new Uint8Array(0), true)
    } catch {
      throw new MirageError('damaged', 'This locked file is damaged.')
    }
  }
  if (outLen !== meta.size) throw new MirageError('damaged', 'This locked file is damaged.')
  opts.onProgress?.(1)
  return { meta, parts }
}

/** Exact output size for a given input size (no compression). */
export function vaultSize(contentBytes: number, metaBytes: number, password: boolean, chunkLog = DEFAULT_CHUNK_LOG): number {
  const C = 1 << chunkLog
  const pt = 4 + metaBytes + contentBytes
  const chunks = Math.max(1, Math.ceil(pt / C))
  return headerLength(password ? FLAG_PASSWORD : 0) + pt + chunks * TAG_LEN
}

export { MAC_LEN }
