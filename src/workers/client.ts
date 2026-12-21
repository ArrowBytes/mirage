import * as Comlink from 'comlink'
import { MirageError, type MirageErrorCode } from '../lib/errors'
import type { CryptoApi } from './crypto.worker'

let remote: Comlink.Remote<CryptoApi> | null = null
export function worker(): Comlink.Remote<CryptoApi> {
  if (!remote) {
    remote = Comlink.wrap<CryptoApi>(new Worker(new URL('./crypto.worker.ts', import.meta.url), { type: 'module', name: 'mirage-crypto' }))
  }
  return remote
}

type Res<T> = { ok: true; value: T } | { ok: false; error: { name: string; code?: string; message: string; position?: number; suggestion?: string } }

export async function unwrap<T>(p: Promise<Res<T>>): Promise<T> {
  const r = await p
  if (r.ok) return r.value
  if (r.error.name === 'MirageError') throw new MirageError(r.error.code as MirageErrorCode, r.error.message, r.error)
  throw new Error(r.error.message)
}

export const progressProxy = (fn: (f: number) => void) => Comlink.proxy(fn)
