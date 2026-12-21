import { describe, expect, it } from 'vitest'
import { makePacket } from '../crypto/keypacket'
import { newFileKey } from '../crypto/vault'
import { MirageError } from '../lib/errors'
import { codec as words, WORDS } from './words/codec'
import { codec as emoji, ALPHABET } from './emoji/codec'
import { codec as chess } from './chess/codec'
import { codec as qr } from './qr/codec'
import { Chess } from 'chess.js'
import type { KeyCarrierCodec } from './types'

const text = (t: string) => ({ kind: 'text' as const, text: t })

async function catchCode(fn: () => unknown): Promise<MirageError> {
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
      const out = await c.encode(p)
      expect(await c.decode(text(out.text!))).toEqual(p)
    }
  })
}

describe('word phrase', () => {
  roundTrips('words', words)
  it('is 23 words and locates a typo', async () => {
    const p = makePacket(newFileKey())
    const t = (await words.encode(p)).text!
    const ws = t.split(' ')
    expect(ws.length).toBe(23)
    const bad = ws.slice()
    bad[7] = WORDS[(WORDS.indexOf(ws[7]) + 1) % WORDS.length]
    const e = await catchCode(() => words.decode(text(bad.join(' '))))
    expect(e.code).toBe('typo')
    expect(e.position).toBe(7)
    expect(e.suggestion).toBe(t)
    const unknown = ws.slice()
    unknown[3] = 'zzzz'
    const e2 = await catchCode(() => words.decode(text(unknown.join(' '))))
    expect(e2.position).toBe(3)
    expect(e2.suggestion).toBe(t)
  })
  it('tolerates numbering, case and punctuation', async () => {
    const p = makePacket(newFileKey())
    const ws = (await words.encode(p)).text!.split(' ')
    const messy = ws.map((w, i) => `${i + 1}. ${w.toUpperCase()},`).join('\n')
    expect(await words.decode(text(messy))).toEqual(p)
  })
  it('detects swapped words', async () => {
    const p = makePacket(newFileKey())
    const t = (await words.encode(p)).text!
    const ws = t.split(' ')
    ;[ws[4], ws[5]] = [ws[5], ws[4]]
    const e = await catchCode(() => words.decode(text(ws.join(' '))))
    expect(e.position).toBe(4)
  })
})

describe('emoji line', () => {
  roundTrips('emoji', emoji)
  it('is 29 emoji, survives variation selectors and spaces, locates typos', async () => {
    const p = makePacket(newFileKey())
    const t = (await emoji.encode(p)).text!
    const arr = Array.from(t)
    expect(arr.length).toBe(29)
    expect(await emoji.decode(text(arr.join('\uFE0F ')))).toEqual(p)
    const bad = arr.slice()
    bad[10] = ALPHABET[(ALPHABET.indexOf(arr[10]) + 5) % 1024]
    const e = await catchCode(() => emoji.decode(text(bad.join(''))))
    expect(e.position).toBe(10)
  })
})

describe('chess game', () => {
  roundTrips('chess', chess)
  it('plays a legal game of about 60 plies', async () => {
    const p = makePacket(newFileKey())
    const out = await chess.encode(p)
    const g = new Chess()
    g.loadPgn(out.text!)
    expect(g.history().length).toBeGreaterThan(45)
    expect(g.history().length).toBeLessThan(80)
    expect(g.isGameOver()).toBe(false)
  })
  it('names the bad move', async () => {
    const p = makePacket(newFileKey())
    const out = await chess.encode(p)
    const broken = out.text!.replace(/ 3\. (\S+)/, ' 3. Qh5x')
    const e = await catchCode(() => chess.decode(text(broken)))
    expect(e.code).toBe('typo')
  })
  it('decodes a .pgn file', async () => {
    const p = makePacket(newFileKey())
    const out = await chess.encode(p)
    expect(await chess.decode({ kind: 'file', name: 'game.pgn', type: '', bytes: out.files[0].data })).toEqual(p)
  })
})

describe('key link / QR content', () => {
  roundTrips('qr', qr)
  it('rejects a changed link', async () => {
    const out = await qr.encode(makePacket(newFileKey()))
    const t = out.text!
    const i = t.length - 3
    const bad = t.slice(0, i) + (t[i] === 'A' ? 'B' : 'A') + t.slice(i + 1)
    expect((await catchCode(() => qr.decode(text(bad)))).code).toBe('typo')
  })
})

describe('chess move generator perft', () => {
  // Known values: https://www.chessprogramming.org/Perft_Results
  it('start position', () => {
    const g = new Chess()
    expect(g.perft(1)).toBe(20)
    expect(g.perft(2)).toBe(400)
    expect(g.perft(3)).toBe(8902)
  })
  it('kiwipete', () => {
    const g = new Chess('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1')
    expect(g.perft(1)).toBe(48)
    expect(g.perft(2)).toBe(2039)
    expect(g.perft(3)).toBe(97862)
  })
  it('position 3', () => {
    const g = new Chess('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1')
    expect(g.perft(1)).toBe(14)
    expect(g.perft(2)).toBe(191)
    expect(g.perft(3)).toBe(2812)
    expect(g.perft(4)).toBe(43238)
  })
  it('position 4', () => {
    const g = new Chess('r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1')
    expect(g.perft(3)).toBe(9467)
  })
})
