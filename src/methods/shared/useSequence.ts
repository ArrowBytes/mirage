import { useEffect, useRef, useState } from 'react'

/**
 * Reveals `count` steps of real output over `ms` (clamped to the carrier's 3–8 s budget).
 * Starts only when `active`; jumps to the end when `skip`. Calls onStep for sound.
 */
export function useSequence(count: number, ms: number, active: boolean, skip: boolean, onStep?: (i: number) => void, onDone?: () => void) {
  const [n, setN] = useState(0)
  const stepRef = useRef(onStep)
  const doneRef = useRef(onDone)
  stepRef.current = onStep
  doneRef.current = onDone
  useEffect(() => {
    if (!active) return
    if (skip || count === 0) {
      setN(count)
      doneRef.current?.()
      return
    }
    let raf = 0
    let shown = 0
    const t0 = performance.now()
    let finished = false
    const tick = (now: number) => {
      const f = Math.min(1, (now - t0) / ms)
      const target = Math.floor(f * count)
      shown = advance(shown, target, stepRef.current)
      setN(shown)
      if (f < 1) raf = requestAnimationFrame(tick)
      else if (!finished) {
        finished = true
        setN(count)
        setTimeout(() => doneRef.current?.(), 450)
      }
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [active, skip, count, ms])
  return n
}

/**
 * Calls onStep for each step from `shown` up to `target` and returns the new count.
 * The increment stays outside the call: `onStep?.(shown++)` skips the increment when there's
 * no callback, which looped forever (and froze the tab) for animations without sound, like chess.
 */
export function advance(shown: number, target: number, onStep?: (i: number) => void): number {
  while (shown < target) {
    onStep?.(shown)
    shown++
  }
  return shown
}

export const clampMs = (ms: number) => Math.max(3000, Math.min(8000, ms))
