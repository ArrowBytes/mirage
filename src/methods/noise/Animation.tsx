import { play } from '../../sound'
import { ImageReveal } from '../shared/Reveal'
import type { AnimationProps } from '../types'

export default function NoiseAnimation(p: AnimationProps) {
  return <ImageReveal p={p} label="Painting the noise" sound={(i) => i % 6 === 0 && play('flick', i / 40)} />
}
