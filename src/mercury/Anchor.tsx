import { useEffect, useRef } from 'react'
import { mercury, type MercuryState } from './store'
import type { MorphShape } from './shapes'

/** Reserves space for the mercury droplet and makes it sit here. */
export function MercuryAnchor({ className = '', shape = 'drop', scale = 0.8, irid = 0, progress = 0 }: { className?: string; shape?: MorphShape; scale?: number; irid?: number; progress?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    mercury.set({ anchor: el })
    return () => {
      if (mercury.get().anchor === el) mercury.set({ anchor: null })
    }
  }, [])
  useEffect(() => {
    const p: Partial<MercuryState> = { shape, scale, irid, progress }
    mercury.set(p)
  }, [shape, scale, irid, progress])
  return <div ref={ref} aria-hidden="true" className={className} />
}
