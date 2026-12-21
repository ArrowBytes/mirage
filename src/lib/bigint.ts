/** Exact mixed-radix conversions between bytes and symbol sequences. */

export function bytesToBig(b: Uint8Array): bigint {
  let n = 0n
  for (const x of b) n = (n << 8n) | BigInt(x)
  return n
}

export function bigToBytes(n: bigint, len: number): Uint8Array {
  const out = new Uint8Array(len)
  for (let i = len - 1; i >= 0; i--) {
    out[i] = Number(n & 255n)
    n >>= 8n
  }
  if (n !== 0n) throw new RangeError('number does not fit')
  return out
}

/** Fixed radix: exactly `count` digits, most significant first. */
export function toDigits(b: Uint8Array, radix: number, count: number): number[] {
  let n = bytesToBig(b)
  const R = BigInt(radix)
  const d: number[] = new Array(count)
  for (let i = count - 1; i >= 0; i--) {
    d[i] = Number(n % R)
    n /= R
  }
  if (n !== 0n) throw new RangeError('not enough digits')
  return d
}

export function fromDigits(d: readonly number[], radix: number, len: number): Uint8Array {
  const R = BigInt(radix)
  let n = 0n
  for (const x of d) {
    if (x < 0 || x >= radix) throw new RangeError('digit out of range')
    n = n * R + BigInt(x)
  }
  return bigToBytes(n, len)
}

/** Number of base-`radix` digits needed to hold `bytes` bytes. */
export function digitsNeeded(bytes: number, radix: number): number {
  return Math.ceil((bytes * 8) / Math.log2(radix) - 1e-9)
}

/**
 * Variable radix, state-driven (chess, cube): least significant digit first.
 * The encoder keeps taking `n mod radix` until `n` is zero; `minSteps` pads with zero digits.
 */
export class RadixReader {
  private n: bigint
  constructor(b: Uint8Array) {
    this.n = bytesToBig(b)
  }
  get done(): boolean {
    return this.n === 0n
  }
  next(radix: number): number {
    const R = BigInt(radix)
    const d = Number(this.n % R)
    this.n /= R
    return d
  }
}

export class RadixWriter {
  private n = 0n
  private mul = 1n
  push(digit: number, radix: number): void {
    this.n += BigInt(digit) * this.mul
    this.mul *= BigInt(radix)
  }
  bytes(len: number): Uint8Array {
    return bigToBytes(this.n, len)
  }
}
