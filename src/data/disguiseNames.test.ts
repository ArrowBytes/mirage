import { describe, expect, it } from 'vitest'
import { cleanBase, nameStyles } from './disguiseNames'

describe('disguise file names', () => {
  it('keeps the seconds in a screenshot name', () => {
    expect(cleanBase('Screenshot 2026-12-23 at 14.32.10')).toBe('Screenshot 2026-12-23 at 14.32.10')
  })
  it('drops a real extension and unsafe characters', () => {
    expect(cleanBase('IMG_4821.jpg')).toBe('IMG_4821')
    expect(cleanBase('our trip.mp3')).toBe('our trip')
    expect(cleanBase('a/b:c*?"<>|.png')).toBe('abc')
  })
  it('never suggests random hex', () => {
    for (const id of ['photo', 'noise', 'song', 'games', 'sheet', 'fasta', 'tune'])
      for (const st of nameStyles(id)) expect(st.base).not.toMatch(/\b(?=[0-9a-f]*[a-f])(?=[0-9a-f]*[0-9])[0-9a-f]{6,}\b/i)
  })
  it('uses the cover’s own name when there is one', () => {
    expect(nameStyles('photo', 'Lisbon 2025.jpg')[0].base).toBe('Lisbon 2025')
  })
})
