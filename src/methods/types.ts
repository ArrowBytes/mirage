import type { ComponentType, LazyExoticComponent } from 'react'
import type { MorphShape } from '../mercury/shapes'

export type PlatformId = 'whatsapp' | 'instagram' | 'telegram' | 'email' | 'discord' | 'drive'
export type CompatLevel = 'ok' | 'document-only' | 'breaks'
export interface Compat {
  level: CompatLevel
  why: string
}

export interface OutFile {
  name: string
  type: string
  data: Uint8Array
}

export interface CarrierOutput {
  /** Copyable text form, if any. */
  text?: string
  /** Downloadable files. */
  files: OutFile[]
  /** Method-specific structured data for the animation and result view. */
  display?: unknown
}

export type ReceivedInput =
  | { kind: 'text'; text: string }
  | { kind: 'file'; name: string; type: string; bytes: Uint8Array }

export interface KeyCarrierCodec {
  encode(packet: Uint8Array): CarrierOutput | Promise<CarrierOutput>
  /** Returns the checksum-valid 36-byte packet, or throws MirageError('typo' | 'not-mirage'). */
  decode(input: ReceivedInput): Uint8Array | Promise<Uint8Array>
}

export interface TransformOpts {
  /** Optional cover (photo, audio, message) chosen by the sender. */
  cover?: OutFile
  coverText?: string
  fileName: string
  /** Decoded cover picture (RGBA), already scaled by the page to fit the data. */
  pixels?: { width: number; height: number; data: Uint8Array }
  /** Decoded cover audio, one Float32Array per channel. */
  audio?: { rate: number; channels: Float32Array[] }
}

export interface TransformCodec {
  /** Largest vault (bytes) this method can hold with these options; Infinity if unbounded. */
  capacity(opts: TransformOpts): number | Promise<number>
  encode(vault: Uint8Array, opts: TransformOpts, onProgress?: (f: number) => void): Promise<CarrierOutput>
  /** Returns the vault bytes. Throws MirageError('missing-piece') if more inputs are needed. */
  decode(inputs: ReceivedInput[], onProgress?: (f: number) => void): Promise<Uint8Array>
}

export interface AnimationProps {
  /** Real progress 0..1 of the encryption/encoding job. */
  progress: number
  /** The real output, once available. The animation reveals it. */
  output: CarrierOutput | null
  /** 'lock' while sending, 'unlock' when the receiver opens it. */
  direction: 'lock' | 'unlock'
  reducedMotion: boolean
  /** Called when the reveal sequence has finished (or immediately when skipped). */
  onDone: () => void
  skip: boolean
}

export interface ReceiverInputProps {
  onSubmit: (input: ReceivedInput) => void
  error?: { message: string; position?: number } | null
}

export interface ResultViewProps {
  output: CarrierOutput
}

export interface FileMeta {
  name: string
  type: string
  size: number
  /** coarse category from MIME + magic bytes */
  category: 'image' | 'video' | 'audio' | 'pdf' | 'text' | 'archive' | 'other'
}

export interface MethodDef {
  id: string
  /** Key carriers: id stored in the vault header. Transforms: container id. Never reuse a number. */
  headerId: number
  kind: 'key-carrier' | 'transform'
  name: string
  /** One line, plain language. */
  tagline: string
  /** How it's referred to in a sentence: "a chess game". */
  noun: string
  /** What the receiver should paste or drop. */
  receiveHint: string
  output: 'text' | 'file' | 'text+file'
  compat: Record<PlatformId, Compat>
  morph: MorphShape
  /** Cheap check without loading the codec. */
  sniff(input: ReceivedInput): boolean
  loadCodec(): Promise<KeyCarrierCodec | TransformCodec>
  Animation: LazyExoticComponent<ComponentType<AnimationProps>>
  ReceiverInput?: LazyExoticComponent<ComponentType<ReceiverInputProps>>
  /** Transforms: can this file go in? (beyond capacity) */
  accepts?(meta: FileMeta): { ok: boolean; reason?: string }
  /** Transforms: honest size/time estimate from vault size. */
  estimate?(vaultBytes: number): { outputBytes: number; seconds: number }
  /** Transforms: hard limit on vault size (bytes) with default options. */
  maxVault?: number
  /** Browser-only post-processing of the output (e.g. render a PNG). */
  finalize?(output: CarrierOutput): Promise<CarrierOutput>
  /** Transforms: needs a cover chosen by the sender. */
  cover?: 'image' | 'audio' | 'text'
}
