/**
 * Shared helpers for carriers whose symbol alphabet depends on position or on
 * earlier symbols (cards, cube). Digits are most significant first.
 */
import { packetValid, PACKET_LEN } from '../../crypto/keypacket'
import { bigToBytes, bytesToBig } from '../../lib/bigint'

const LIMIT = 1n << BigInt(PACKET_LEN * 8)

/** Splits the packet into digits, given a function that returns the radix of digit i from the digits before it. LSB = last digit. */
export function toMixed(packet: Uint8Array, count: number, radixAt: (i: number, prev: number[]) => number): number[] {
  // Encode least significant first from the front, so each radix can depend on earlier digits.
  let n = bytesToBig(packet)
  const d: number[] = []
  for (let i = 0; i < count; i++) {
    const R = BigInt(radixAt(i, d))
    d.push(Number(n % R))
    n /= R
  }
  if (n !== 0n) throw new RangeError('not enough digits')
  return d
}

/** Inverse of toMixed. Returns null if the result isn't a checksum-valid packet. */
export function fromMixed(d: readonly number[], radices: readonly number[]): Uint8Array | null {
  let n = 0n
  for (let i = d.length - 1; i >= 0; i--) {
    if (d[i] < 0 || d[i] >= radices[i]) return null
    n = n * BigInt(radices[i]) + BigInt(d[i])
  }
  if (n >= LIMIT) return null
  const p = bigToBytes(n, PACKET_LEN)
  return packetValid(p) ? p : null
}
