/** Lazy loaders for transform codecs (worker side). One line per transform method. */
import type { TransformCodec } from './types'

const loaders: Record<string, () => Promise<{ codec: TransformCodec }>> = {
  photo: () => import('./photo/codec'),
  noise: () => import('./noise/codec'),
  song: () => import('./song/codec'),
  games: () => import('./games/codec'),
  invisible: () => import('./invisible/codec'),
  glyph: () => import('./glyph/codec'),
  twin: () => import('./twin/codec'),
  sheet: () => import('./sheet/codec'),
  fasta: () => import('./fasta/codec'),
  tune: () => import('./tune/codec'),
}

export function registerTransformLoader(id: string, load: () => Promise<{ codec: TransformCodec }>) {
  loaders[id] = load
}

export async function loadTransform(id: string): Promise<TransformCodec> {
  const l = loaders[id]
  if (!l) throw new Error(`unknown transform ${id}`)
  return (await l()).codec
}
