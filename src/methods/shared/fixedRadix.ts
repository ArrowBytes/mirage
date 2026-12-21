/**
 * Shared logic for carriers that are a fixed-length sequence of symbols from one alphabet
 * (words, emoji, I Ching, DNA). Includes checksum-driven typo location.
 */
import { packetValid, PACKET_LEN } from '../../crypto/keypacket'
import { bigToBytes, digitsNeeded, toDigits } from '../../lib/bigint'
import { MirageError } from '../../lib/errors'

export function encodeFixed(packet: Uint8Array, radix: number): number[] {
  return toDigits(packet, radix, digitsNeeded(PACKET_LEN, radix))
}

function valueOf(d: readonly number[], R: bigint): bigint {
  let n = 0n
  for (const x of d) n = n * R + BigInt(x)
  return n
}

const LIMIT = 1n << BigInt(PACKET_LEN * 8)

function tryPacket(n: bigint): Uint8Array | null {
  if (n < 0n || n >= LIMIT) return null
  const p = bigToBytes(n, PACKET_LEN)
  return packetValid(p) ? p : null
}

export interface FixedDecodeOpts {
  radix: number
  /** What one symbol is called in messages: "word", "emoji". */
  unit: string
  /** Turns digits back into the user-facing text for suggestions. */
  render: (digits: number[]) => string
  /** Skip the brute-force substitution search above this many candidates. */
  searchLimit?: number
}

/**
 * Decodes digits to a checksum-valid packet. On failure, looks for a single
 * substitution or adjacent swap that fixes it, and reports where.
 * `unknownAt` marks positions whose symbol wasn't recognised at all.
 */
export function decodeFixed(digits: (number | null)[], o: FixedDecodeOpts): Uint8Array {
  const need = digitsNeeded(PACKET_LEN, o.radix)
  const unit = o.unit
  if (digits.length < need) {
    throw new MirageError('typo', `This key is too short: it needs ${need} ${unit}s and has ${digits.length}.`, { position: digits.length })
  }
  if (digits.length > need) {
    throw new MirageError('typo', `This key is too long: it needs ${need} ${unit}s and has ${digits.length}.`, { position: need })
  }
  const R = BigInt(o.radix)
  const unknown = digits.findIndex((d) => d === null)
  const d = digits.map((x) => x ?? 0)
  const pow: bigint[] = new Array(need)
  pow[need - 1] = 1n
  for (let i = need - 2; i >= 0; i--) pow[i] = pow[i + 1] * R

  const base = valueOf(d, R)
  if (unknown < 0) {
    const ok = tryPacket(base)
    if (ok) return ok
  }

  // Candidate positions: the unknown one if any, else all.
  const positions = unknown >= 0 ? [unknown] : [...Array(need).keys()]
  const searchLimit = o.searchLimit ?? 400_000
  const fixes: { pos: number; digits: number[] }[] = []
  if (positions.length * o.radix <= searchLimit) {
    for (const i of positions) {
      const without = base - BigInt(d[i]) * pow[i]
      for (let v = 0; v < o.radix && fixes.length < 3; v++) {
        if (v === d[i] && unknown < 0) continue
        if (tryPacket(without + BigInt(v) * pow[i])) {
          const nd = d.slice()
          nd[i] = v
          fixes.push({ pos: i, digits: nd })
        }
      }
    }
  }
  if (unknown < 0) {
    for (let i = 0; i + 1 < need && fixes.length < 3; i++) {
      if (d[i] === d[i + 1]) continue
      const nd = d.slice()
      ;[nd[i], nd[i + 1]] = [nd[i + 1], nd[i]]
      if (tryPacket(valueOf(nd, R))) fixes.push({ pos: i, digits: nd })
    }
  }
  if (fixes.length === 1) {
    const f = fixes[0]
    throw new MirageError('typo', `There’s a typo near ${unit} ${f.pos + 1}.`, { position: f.pos, suggestion: o.render(f.digits) })
  }
  if (unknown >= 0) {
    throw new MirageError('typo', `${cap(unit)} ${unknown + 1} isn’t one Mirage uses. Check the spelling.`, { position: unknown })
  }
  throw new MirageError('typo', `This key has more than one mistake. Check each ${unit} against what you were sent.`)
}

function cap(s: string) {
  return s[0].toUpperCase() + s.slice(1)
}
