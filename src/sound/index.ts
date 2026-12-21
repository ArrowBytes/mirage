/**
 * Tone.js sound, loaded lazily on the first user gesture. Soft, short, quiet.
 * Global mute remembered in localStorage.
 */
type ToneNS = typeof import('tone')

export type SoundName =
  | 'tap' // UI press
  | 'select' // choice made
  | 'swallow' // file dropped into the mercury
  | 'swell' // the mercury morphs
  | 'tick' // a symbol lands (pitch varies)
  | 'wood' // chess piece
  | 'spark' // capture
  | 'flick' // card
  | 'whoosh' // cube turn, layers sliding
  | 'note' // melody note (pitch given)
  | 'coin' // I Ching coin
  | 'chime' // success
  | 'error'

const KEY = 'mirage:muted'
let muted = typeof localStorage !== 'undefined' && localStorage.getItem(KEY) === '1'
const listeners = new Set<(m: boolean) => void>()
let tone: ToneNS | null = null
let loading: Promise<void> | null = null
let kit: ReturnType<typeof makeKit> | null = null

export function isMuted() {
  return muted
}
export function setMuted(m: boolean) {
  muted = m
  localStorage.setItem(KEY, m ? '1' : '0')
  listeners.forEach((l) => l(m))
  if (!m) void ensure()
}
export function onMuteChange(l: (m: boolean) => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

/** Call from a user gesture handler. Safe to call often. */
export function ensure(): Promise<void> {
  if (muted) return Promise.resolve()
  if (!loading) {
    loading = import('tone').then(async (T) => {
      tone = T
      await T.start()
      kit = makeKit(T)
    })
  }
  return loading
}

function makeKit(T: ToneNS) {
  const out = new T.Volume(-16).toDestination()
  const verb = new T.Reverb({ decay: 2.4, wet: 0.22 }).connect(out)
  const metal = new T.MetalSynth({ envelope: { attack: 0.001, decay: 0.09, release: 0.05 }, harmonicity: 5.1, modulationIndex: 16, resonance: 3200, octaves: 1.2, volume: -22 }).connect(verb)
  const chime = new T.PolySynth(T.FMSynth, { harmonicity: 3.01, modulationIndex: 6, envelope: { attack: 0.002, decay: 0.9, sustain: 0, release: 1.2 }, modulationEnvelope: { attack: 0.002, decay: 0.4, sustain: 0, release: 0.4 }, volume: -12 }).connect(verb)
  const wood = new T.MembraneSynth({ pitchDecay: 0.008, octaves: 2.5, envelope: { attack: 0.001, decay: 0.12, sustain: 0, release: 0.05 }, volume: -8 }).connect(verb)
  const noiseF = new T.Filter(2400, 'bandpass').connect(verb)
  const noise = new T.NoiseSynth({ noise: { type: 'pink' }, envelope: { attack: 0.004, decay: 0.07, sustain: 0, release: 0.03 }, volume: -14 }).connect(noiseF)
  const swellF = new T.Filter(300, 'lowpass').connect(verb)
  const swell = new T.Synth({ oscillator: { type: 'sine' }, envelope: { attack: 0.25, decay: 0.6, sustain: 0.1, release: 0.8 }, volume: -14 }).connect(swellF)
  const note = new T.PolySynth(T.Synth, { oscillator: { type: 'triangle' }, envelope: { attack: 0.005, decay: 0.35, sustain: 0.1, release: 0.6 }, volume: -10 }).connect(verb)
  return { T, metal, chime, wood, noise, noiseF, swell, swellF, note }
}

let lastAt = 0
/** Plays a short sound. `pitch` is 0..1 (or a note name for 'note'). */
export function play(name: SoundName, pitch: number | string = 0.5) {
  if (muted || !kit || !tone) return
  const k = kit
  const now = tone.now()
  // keep scheduling monotonic so fast sequences never throw
  const t = Math.max(now, lastAt + 0.004)
  lastAt = t
  const p = typeof pitch === 'number' ? pitch : 0.5
  try {
    switch (name) {
      case 'tap':
        k.metal.triggerAttackRelease(380 + p * 120, 0.03, t, 0.35)
        break
      case 'select':
        k.chime.triggerAttackRelease(['E5'], 0.08, t, 0.35)
        break
      case 'tick':
        k.metal.triggerAttackRelease(500 + p * 700, 0.02, t, 0.25)
        break
      case 'wood':
        k.wood.triggerAttackRelease(110 + p * 90, 0.08, t, 0.7)
        break
      case 'spark':
        k.metal.triggerAttackRelease(1400 + p * 600, 0.05, t, 0.6)
        break
      case 'flick':
        k.noiseF.frequency.setValueAtTime(3000 + p * 2500, t)
        k.noise.triggerAttackRelease(0.04, t, 0.6)
        break
      case 'whoosh':
        k.noiseF.frequency.setValueAtTime(700, t)
        k.noiseF.frequency.exponentialRampToValueAtTime(2600, t + 0.18)
        k.noise.triggerAttackRelease(0.2, t, 0.45)
        break
      case 'coin':
        k.metal.triggerAttackRelease(900 + p * 300, 0.12, t, 0.5)
        break
      case 'note':
        k.note.triggerAttackRelease(typeof pitch === 'string' ? pitch : 'C5', 0.18, t, 0.6)
        break
      case 'swallow':
        k.swellF.frequency.setValueAtTime(200, t)
        k.swellF.frequency.exponentialRampToValueAtTime(900, t + 0.35)
        k.swell.triggerAttackRelease('A2', 0.4, t, 0.8)
        break
      case 'swell':
        k.swellF.frequency.setValueAtTime(150, t)
        k.swellF.frequency.exponentialRampToValueAtTime(1200, t + 0.9)
        k.swell.triggerAttackRelease('E2', 1.0, t, 0.7)
        break
      case 'chime':
        k.chime.triggerAttackRelease(['E5', 'B5', 'G#6'], 0.5, t, 0.4)
        break
      case 'error':
        k.chime.triggerAttackRelease(['D4', 'C#4'], 0.2, t, 0.3)
        break
    }
  } catch {
    /* audio scheduling hiccup: ignore */
  }
}
