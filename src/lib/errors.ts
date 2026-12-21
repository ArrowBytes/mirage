export type MirageErrorCode =
  | 'wrong-key' // header MAC or password unwrap failed
  | 'damaged' // a chunk failed authentication, or the file is cut short
  | 'recompressed' // looks like a chat app re-encoded it
  | 'not-mirage' // not something Mirage made
  | 'unsupported' // newer format version, unknown method
  | 'typo' // key carrier checksum failed
  | 'missing-piece' // need another input
  | 'too-big' // over a method's capacity

export class MirageError extends Error {
  readonly code: MirageErrorCode
  /** For typos: 0-based index of the symbol that is probably wrong. */
  readonly position?: number
  /** For typos: a suggested corrected input, if a single edit fixes it. */
  readonly suggestion?: string
  constructor(code: MirageErrorCode, message: string, extra?: { position?: number; suggestion?: string }) {
    super(message)
    this.name = 'MirageError'
    this.code = code
    this.position = extra?.position
    this.suggestion = extra?.suggestion
  }
}

export function isMirageError(e: unknown): e is MirageError {
  return (
    e instanceof MirageError ||
    (typeof e === 'object' && e !== null && (e as { name?: string }).name === 'MirageError')
  )
}

/** Errors cross the worker boundary as plain objects; rebuild them. */
export function serializeError(e: unknown): { name: string; code?: string; message: string; position?: number; suggestion?: string } {
  if (isMirageError(e)) return { name: 'MirageError', code: e.code, message: e.message, position: e.position, suggestion: e.suggestion }
  return { name: 'Error', message: e instanceof Error ? e.message : String(e) }
}
