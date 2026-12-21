/** Global state for the mercury droplet. Screens call `mercury.set(...)`; the renderer reads it every frame. */
import type { MorphShape } from './shapes'

export interface MercuryState {
  /** Element whose box the droplet sits in. null = hidden. */
  anchor: HTMLElement | null
  /** Droplet radius as a fraction of the anchor's half-size. */
  scale: number
  shape: MorphShape
  /** Iridescent thin-film amount 0..1 (state only: progress, selection, success). */
  irid: number
  progress: number
}

type Listener = () => void

const state: MercuryState = { anchor: null, scale: 0.8, shape: 'drop', irid: 0, progress: 0 }
let pulseAt = -1
const listeners = new Set<Listener>()

export const mercury = {
  get: () => state,
  set(p: Partial<MercuryState>) {
    Object.assign(state, p)
    listeners.forEach((l) => l())
  },
  /** A quick swell: file swallowed, piece accepted. */
  pulse() {
    pulseAt = performance.now()
  },
  pulseAge: () => (pulseAt < 0 ? Infinity : performance.now() - pulseAt),
  subscribe(l: Listener) {
    listeners.add(l)
    return () => listeners.delete(l)
  },
}
