/// <reference lib="webworker" />
import * as Comlink from 'comlink'
import { concat } from '../lib/bytes'
import { serializeError } from '../lib/errors'
import { decryptVault, encryptVault, type Lock, type Unlock, type VaultMeta } from '../crypto/vault'
import { loadTransform } from '../methods/transforms'
import type { ReceivedInput, TransformOpts } from '../methods/types'

type Res<T> = { ok: true; value: T } | { ok: false; error: ReturnType<typeof serializeError> }
async function wrap<T>(fn: () => Promise<T>): Promise<Res<T>> {
  try {
    return { ok: true, value: await fn() }
  } catch (e) {
    return { ok: false, error: serializeError(e) }
  }
}

const api = {
  lock(input: Blob, meta: VaultMeta, lock: Lock, compress: boolean, onProgress: (f: number) => void) {
    return wrap(async () => {
      const parts = await encryptVault(input, meta, lock, { compress, onProgress })
      return new Blob(parts as BlobPart[], { type: 'application/x-mirage' })
    })
  },
  unlock(input: Blob, unlock: Unlock, onProgress: (f: number) => void) {
    return wrap(async () => {
      const { meta, parts } = await decryptVault(input, unlock, { onProgress })
      return { meta, blob: new Blob(parts as BlobPart[], { type: meta.type || 'application/octet-stream' }) }
    })
  },
  transformEncode(methodId: string, vault: Blob, opts: TransformOpts, onProgress: (f: number) => void) {
    return wrap(async () => {
      const codec = await loadTransform(methodId)
      return codec.encode(new Uint8Array(await vault.arrayBuffer()), opts, onProgress)
    })
  },
  transformDecode(methodId: string, inputs: ReceivedInput[], onProgress: (f: number) => void) {
    return wrap(async () => {
      const codec = await loadTransform(methodId)
      const vault = await codec.decode(inputs, onProgress)
      return new Blob([vault as BlobPart], { type: 'application/x-mirage' })
    })
  },
  transformCapacity(methodId: string, opts: TransformOpts) {
    return wrap(async () => (await loadTransform(methodId)).capacity(opts))
  },
  concat(parts: Uint8Array[]) {
    return concat(parts)
  },
}

export type CryptoApi = typeof api
Comlink.expose(api)
