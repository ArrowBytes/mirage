/** FIFO byte queue: push arbitrary pieces, take exact lengths. */
export class ByteQueue {
  private parts: Uint8Array[] = []
  private head = 0 // offset into parts[0]
  length = 0

  push(b: Uint8Array): void {
    if (b.length === 0) return
    this.parts.push(b)
    this.length += b.length
  }

  take(n: number): Uint8Array<ArrayBuffer> {
    if (n > this.length) throw new RangeError('ByteQueue underflow')
    const out = new Uint8Array(n)
    let o = 0
    while (o < n) {
      const p = this.parts[0]
      const avail = p.length - this.head
      const k = Math.min(avail, n - o)
      out.set(p.subarray(this.head, this.head + k), o)
      o += k
      this.head += k
      if (this.head === p.length) {
        this.parts.shift()
        this.head = 0
      }
    }
    this.length -= n
    return out
  }

  /** Copy of the first n bytes without consuming them. */
  peek(n: number): Uint8Array<ArrayBuffer> {
    n = Math.min(n, this.length)
    const out = new Uint8Array(n)
    let o = 0
    let h = this.head
    for (const p of this.parts) {
      if (o >= n) break
      const k = Math.min(p.length - h, n - o)
      out.set(p.subarray(h, h + k), o)
      o += k
      h = 0
    }
    return out
  }

  takeAll(): Uint8Array<ArrayBuffer> {
    return this.take(this.length)
  }
}

/** Iterate a Blob (or bytes) in pieces. */
export async function* chunksOf(input: Blob | Uint8Array, pieceSize = 1 << 20): AsyncGenerator<Uint8Array> {
  if (input instanceof Uint8Array) {
    for (let i = 0; i < input.length; i += pieceSize) yield input.subarray(i, i + pieceSize)
    return
  }
  // Blob.stream() is streaming in browsers; fall back to slicing where stream() is missing.
  if (typeof input.stream === 'function') {
    const reader = input.stream().getReader()
    for (;;) {
      const { done, value } = await reader.read()
      if (done) return
      if (value && value.length) yield value
    }
  }
  for (let i = 0; i < input.size; i += pieceSize) {
    yield new Uint8Array(await input.slice(i, i + pieceSize).arrayBuffer())
  }
}
