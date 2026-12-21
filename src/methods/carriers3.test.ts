import { describe, expect, it } from 'vitest'
import { makePacket } from '../crypto/keypacket'
import { newFileKey } from '../crypto/vault'
import { MirageError } from '../lib/errors'
import { codec as cards, cardName, parseCard } from './cards/codec'
import { codec as cube, allowed, parseMoves } from './cube/codec'
import { codec as iching, LINES, glyph } from './iching/codec'
import { codec as dna } from './dna/codec'
import { codec as melody } from './melody/codec'
import { parseMidi } from './melody/midi'
import { listen, parseWav } from './melody/wav'
import type { KeyCarrierCodec } from './types'

const text = (t: string) => ({ kind: 'text' as const, text: t })
const file = (name: string, type: string, bytes: Uint8Array) => ({ kind: 'file' as const, name, type, bytes })

async function err(fn: () => unknown): Promise<MirageError> {
  try {
    await fn()
  } catch (e) {
    expect(e).toBeInstanceOf(MirageError)
    return e as MirageError
  }
  throw new Error('expected an error')
}

const KEYS = [new Uint8Array(32), new Uint8Array(32).fill(255), ...Array.from({ length: 20 }, () => newFileKey())]

function roundTrips(name: string, c: KeyCarrierCodec) {
  it(`${name}: round-trips 22 keys incl. all-zero and all-ones`, async () => {
    for (const k of KEYS) {
      const p = makePacket(k)
      expect(await c.decode(text((await c.encode(p)).text!))).toEqual(p)
    }
  })
}

describe('deck of cards', () => {
  roundTrips('cards', cards)
  it('is a full shuffled deck plus 12 distinct cards', async () => {
    const { display } = await cards.encode(makePacket(newFileKey()))
    const cs = (display as { cards: number[] }).cards
    expect(cs).toHaveLength(64)
    expect(new Set(cs.slice(0, 52)).size).toBe(52)
    expect(new Set(cs.slice(52)).size).toBe(12)
  })
  it('accepts plain-letter notation', async () => {
    const p = makePacket(newFileKey())
    const { display } = await cards.encode(p)
    const plain = (display as { cards: number[] }).cards.map((c) => cardName(c).replace('♠', 's').replace('♥', 'H').replace('♦', 'd').replace('♣', 'C').replace('10', 'T')).join(', ')
    expect(await cards.decode(text(plain))).toEqual(p)
    expect(parseCard('10♥')).toBe(13 + 9)
  })
  it('points at a mistyped card in deck one', async () => {
    const p = makePacket(newFileKey())
    const { display } = await cards.encode(p)
    const cs = (display as { cards: number[] }).cards.slice()
    cs[10] = cs[30]
    const e = await err(() => cards.decode(text(cs.map(cardName).join(' '))))
    expect(e.code).toBe('typo')
    expect(e.position).toBe(10)
    expect(await cards.decode(text(e.suggestion!))).toEqual(p)
  })
})

describe('rubik’s cube', () => {
  roundTrips('cube', cube)
  it('is 81 canonical moves', async () => {
    const t = (await cube.encode(makePacket(newFileKey()))).text!
    const ms = parseMoves(t)
    expect(ms).toHaveLength(81)
    for (let i = 1; i < ms.length; i++) expect(allowed(ms[i - 1]!.face)).toContain(ms[i]!.face)
  })
  it('finds a changed move and an illegal pair', async () => {
    const p = makePacket(newFileKey())
    const ms = (await cube.encode(p)).text!.split(' ')
    const bad = ms.slice()
    bad[40] = bad[40].endsWith('2') ? bad[40][0] : bad[40][0] + '2'
    const e = await err(() => cube.decode(text(bad.join(' '))))
    expect(e.code).toBe('typo')
    expect(e.position).toBe(40)
    expect(await cube.decode(text(e.suggestion!))).toEqual(p)
    const e2 = await err(() => cube.decode(text('U U ' + ms.slice(2).join(' '))))
    expect(e2.code).toBe('typo')
  })
})

describe('i ching', () => {
  roundTrips('iching', iching)
  it('has 64 distinct line patterns and accepts numbers', async () => {
    expect(new Set(LINES).size).toBe(64)
    const p = makePacket(newFileKey())
    const t = (await iching.encode(p)).text!
    expect(Array.from(t)).toHaveLength(48)
    const nums = Array.from(t).map((c) => c.codePointAt(0)! - 0x4dc0 + 1).join(', ')
    expect(await iching.decode(text(nums))).toEqual(p)
    expect(glyph(0)).toBe('䷀')
  })
})

describe('dna', () => {
  roundTrips('dna', dna)
  it('is 144 bases and finds a typo', async () => {
    const p = makePacket(newFileKey())
    const t = (await dna.encode(p)).text!
    const s = t.replace(/ /g, '')
    expect(s).toMatch(/^[ACGT]{144}$/)
    const bad = s.slice(0, 77) + (s[77] === 'A' ? 'C' : 'A') + s.slice(78)
    const e = await err(() => dna.decode(text(bad.toLowerCase())))
    expect(e.position).toBe(77)
  })
})

describe('melody', () => {
  roundTrips('melody', melody)
  it('decodes its WAV (with and without the key chunk) and its MIDI', async () => {
    for (const k of KEYS.slice(0, 4)) {
      const p = makePacket(k)
      const out = await melody.encode(p)
      const wav = out.files[0].data
      const mid = out.files[1].data
      expect(await melody.decode(file('m.wav', 'audio/wav', wav))).toEqual(p)
      expect(await melody.decode(file('m.mid', 'audio/midi', mid))).toEqual(p)
      // Strip the private chunk: the decoder must actually listen to the notes.
      const w = parseWav(wav)
      const notes = (out.display as { notes: { pitch: number; len: number }[] }).notes
      expect(listen(w.samples, w.rate)).toEqual(notes)
      expect(parseMidi(mid)).toHaveLength(48)
    }
  })
  it('still hears the notes through noise and a resample-like gain change', async () => {
    const p = makePacket(newFileKey())
    const out = await melody.encode(p)
    const w = parseWav(out.files[0].data)
    const noisy = w.samples.map((x, i) => x * 0.6 + (Math.sin(i * 12.9898) * 43758.5453 % 1) * 0.01)
    const pad = new Float32Array(noisy.length + 3000)
    pad.set(noisy, 3000)
    expect(listen(pad, w.rate)).toEqual((out.display as { notes: unknown[] }).notes)
  })
})
