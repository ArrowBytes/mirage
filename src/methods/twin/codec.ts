/**
 * Twin shares: the framed vault XORed with a fresh random pad. One share is the pad,
 * the other is the XOR. Either share alone is uniformly random; both together give the vault.
 */
import { concat, equalCT, randomBytes, utf8 } from '../../lib/bytes'
import { MirageError } from '../../lib/errors'
import type { ReceivedInput, TransformCodec } from '../types'
import { frame, unframe } from '../shared/frame'

const MAGIC = utf8('MRGTWIN1')
const HEAD = MAGIC.length + 8 + 1
export const MAX_VAULT = 2 * 1024 * 1024 * 1024

export const isShare = (b: Uint8Array) => b.length > HEAD && equalCT(b.subarray(0, MAGIC.length), MAGIC)

export const codec: TransformCodec = {
  capacity: () => MAX_VAULT,
  async encode(vault, _o, onProgress) {
    const data = frame(vault)
    const pad = randomBytes(data.length)
    onProgress?.(0.4)
    const x = new Uint8Array(data.length)
    for (let i = 0; i < data.length; i++) x[i] = data[i] ^ pad[i]
    const pair = randomBytes(8)
    const share = (n: number, body: Uint8Array) => concat([MAGIC, pair, new Uint8Array([n]), body])
    onProgress?.(1)
    return {
      files: [
        { name: 'part-1.bin', type: 'application/octet-stream', data: share(1, pad) },
        { name: 'part-2.bin', type: 'application/octet-stream', data: share(2, x) },
      ],
    }
  },
  async decode(inputs: ReceivedInput[]) {
    const shares = inputs.flatMap((i) => (i.kind === 'file' && isShare(i.bytes) ? [i.bytes] : []))
    if (!shares.length) throw new MirageError('not-mirage', 'Not a twin share.')
    const a = shares.find((s) => s[HEAD - 1] === 1)
    const b = shares.find((s) => s[HEAD - 1] === 2 && (!a || equalCT(s.subarray(MAGIC.length, HEAD - 1), a.subarray(MAGIC.length, HEAD - 1))))
    if (!a || !b) throw new MirageError('missing-piece', 'This is one half of a pair. Add the other half too.')
    if (a.length !== b.length) throw new MirageError('damaged', 'The two halves don’t match in size. One was cut short.')
    const out = new Uint8Array(a.length - HEAD)
    for (let i = 0; i < out.length; i++) out[i] = a[HEAD + i] ^ b[HEAD + i]
    return unframe(out)
  },
}
