import { cards } from './cards'
import { chess } from './chess'
import { cube } from './cube'
import { dna } from './dna'
import { iching } from './iching'
import { melody } from './melody'
import { emoji } from './emoji'
import { qr } from './qr'
import type { MethodDef } from './types'
import { words } from './words'

/** Every method, in gallery order. Add new methods here (see the add-a-method skill). */
export const METHODS: MethodDef[] = [chess, words, emoji, qr, cards, melody, cube, iching, dna]

export const byId = (id: string) => METHODS.find((m) => m.id === id)
export const byHeaderId = (n: number) => METHODS.find((m) => m.kind === 'key-carrier' && m.headerId === n)
export const keyCarriers = () => METHODS.filter((m) => m.kind === 'key-carrier')
export const transforms = () => METHODS.filter((m) => m.kind === 'transform')
