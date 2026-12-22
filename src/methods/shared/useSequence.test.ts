import { describe, expect, it } from 'vitest'
import { advance } from './useSequence'

describe('animation sequencer', () => {
  it('advances without a step callback (the chess animation has none; this used to loop forever)', () => {
    expect(advance(0, 5)).toBe(5)
    expect(advance(3, 3)).toBe(3)
  })
  it('calls the step callback once per step, in order', () => {
    const seen: number[] = []
    expect(advance(2, 6, (i) => seen.push(i))).toBe(6)
    expect(seen).toEqual([2, 3, 4, 5])
  })
})
