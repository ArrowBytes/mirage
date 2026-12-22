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
import { photo } from './photo'
import { noise } from './noise'
import { song } from './song'
import { games } from './games'
import { invisible } from './invisible'
import { glyph } from './glyph'
import { twin } from './twin'
import { sheet } from './sheet'
import { fasta } from './fasta'
import { tune } from './tune'

/** Every method, in gallery order. Add new methods here (see the add-a-method skill). */
export const METHODS: MethodDef[] = [chess, words, emoji, qr, cards, melody, cube, iching, dna, photo, noise, song, games, invisible, glyph, twin, sheet, fasta, tune]

export const byId = (id: string) => METHODS.find((m) => m.id === id)
export const byHeaderId = (n: number) => METHODS.find((m) => m.kind === 'key-carrier' && m.headerId === n)
export const keyCarriers = () => METHODS.filter((m) => m.kind === 'key-carrier')
export const transforms = () => METHODS.filter((m) => m.kind === 'transform')
/** Disguises offered to senders: outputs that look like ordinary files. Twin shares (two random .bin halves) still open, but aren't offered. */
export const disguises = () => transforms().filter((m) => m.id !== 'twin')
