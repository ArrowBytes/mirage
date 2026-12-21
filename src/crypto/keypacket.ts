/**
 * Key packet carried by every key carrier: 32-byte file key ‖ first 4 bytes of SHA-256(key).
 * The checksum turns typos into "there's a typo near X" instead of "wrong key".
 */
import { sha256 } from '@noble/hashes/sha2.js'
import { equalCT } from '../lib/bytes'

export const KEY_LEN = 32
export const CHECK_LEN = 4
export const PACKET_LEN = KEY_LEN + CHECK_LEN
export const PACKET_BITS = PACKET_LEN * 8

export function makePacket(key: Uint8Array): Uint8Array {
  if (key.length !== KEY_LEN) throw new Error('key must be 32 bytes')
  const p = new Uint8Array(PACKET_LEN)
  p.set(key, 0)
  p.set(sha256(key).subarray(0, CHECK_LEN), KEY_LEN)
  return p
}

export function packetValid(p: Uint8Array): boolean {
  if (p.length !== PACKET_LEN) return false
  return equalCT(sha256(p.subarray(0, KEY_LEN)).subarray(0, CHECK_LEN), p.subarray(KEY_LEN))
}

export function packetKey(p: Uint8Array): Uint8Array {
  return p.slice(0, KEY_LEN)
}
