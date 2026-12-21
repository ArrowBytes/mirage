/**
 * Every transform stores `u32le length ‖ vault`, so trailing padding is ignored
 * and a wrong guess (not our container) is caught by the vault's magic bytes.
 */
import { hasMagic } from '../../crypto/format'
import { concat, readU32le, u32le } from '../../lib/bytes'
import { MirageError } from '../../lib/errors'

export const frame = (vault: Uint8Array) => concat([u32le(vault.length), vault])
export const framedLen = (vaultBytes: number) => vaultBytes + 4

/** Reads the length first (from the first 4 bytes); returns how many bytes in total are needed. */
export function needed(head: Uint8Array): number {
  if (head.length < 4) throw new MirageError('not-mirage', 'Nothing hidden here.')
  return 4 + readU32le(head, 0)
}

export function unframe(b: Uint8Array): Uint8Array {
  if (b.length < 10) throw new MirageError('not-mirage', 'Nothing hidden here.')
  const n = readU32le(b, 0)
  if (n < 6 || 4 + n > b.length) {
    if (n >= 6 && n < 1 << 30 && hasMagic(b.subarray(4))) throw new MirageError('damaged', 'Part of the hidden file is missing. Ask your friend to send it again, whole.')
    throw new MirageError('not-mirage', 'Nothing hidden here.')
  }
  const v = b.subarray(4, 4 + n)
  if (!hasMagic(v)) throw new MirageError('not-mirage', 'Nothing hidden here.')
  return v
}

/** MSB-first bit stream of fixed-width symbols. */
export class BitWriter {
  private out: number[] = []
  private acc = 0
  private n = 0
  push(v: number, bits: number) {
    for (let i = bits - 1; i >= 0; i--) {
      this.acc = (this.acc << 1) | ((v >> i) & 1)
      if (++this.n === 8) {
        this.out.push(this.acc)
        this.acc = 0
        this.n = 0
      }
    }
  }
  bytes() {
    return new Uint8Array(this.out)
  }
}

/** Splits bytes into `bits`-wide symbols (last one zero-padded). */
export function toSymbols(b: Uint8Array, bits: number): number[] {
  const out: number[] = []
  let acc = 0
  let n = 0
  for (const x of b) {
    acc = (acc << 8) | x
    n += 8
    while (n >= bits) {
      n -= bits
      out.push((acc >> n) & ((1 << bits) - 1))
    }
    acc &= (1 << n) - 1
  }
  if (n > 0) out.push((acc << (bits - n)) & ((1 << bits) - 1))
  return out
}

export function fromSymbols(s: ArrayLike<number>, bits: number): Uint8Array {
  const w = new BitWriter()
  for (let i = 0; i < s.length; i++) w.push(s[i], bits)
  return w.bytes()
}
