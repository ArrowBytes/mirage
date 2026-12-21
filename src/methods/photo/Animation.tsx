import { play } from '../../sound'
import { ImageReveal } from '../shared/Reveal'
import type { AnimationProps } from '../types'

export default function PhotoAnimation(p: AnimationProps) {
  return <ImageReveal p={p} label="Hiding your file in the photo" sound={(i) => i % 8 === 0 && play('tick', i / 40)} />
}
