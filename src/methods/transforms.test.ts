import { describe, expect, it } from 'vitest'
import { concat, randomBytes } from '../lib/bytes'
import { decryptVault, encryptVault, newFileKey } from '../crypto/vault'
import { MirageError } from '../lib/errors'
import { decodePng, encodePng } from '../lib/png'
import type { ReceivedInput, TransformCodec } from './types'
import { codec as photo } from './photo/codec'
import { codec as noise } from './noise/codec'
import { codec as song } from './song/codec'
import { codec as games } from './games/codec'
import { codec as invisible } from './invisible/codec'
import { codec as glyph } from './glyph/codec'
import { codec as twin } from './twin/codec'
import { codec as sheet } from './sheet/codec'
import { codec as fasta } from './fasta/codec'
import { codec as tune } from './tune/codec'
import { transforms } from './registry'

const key = newFileKey()
async function vaultOf(n: number) {
  const data = randomBytes(n)
  const parts = await encryptVault(data, { name: 'x.bin', type: 'application/octet-stream', size: n }, { kind: 'key', fileKey: key, carrierId: 1 }, { compress: false })
  return { data, vault: concat(parts as Uint8Array[]) }
}
function toInputs(out: Awaited<ReturnType<TransformCodec['encode']>>): ReceivedInput[] {
  if (out.files.length) return out.files.map((f) => ({ kind: 'file' as const, name: f.name, type: f.type, bytes: f.data }))
  return [{ kind: 'text', text: out.text! }]
}
async function code(fn: () => unknown) {
  try {
    await fn()
  } catch (e) {
    expect(e).toBeInstanceOf(MirageError)
    return (e as MirageError).code
  }
  return 'no error'
}

const CASES: [string, TransformCodec, number[]][] = [
  ['photo', photo, [0, 1, 33, 65535, 65537, 1 << 20]],
  ['noise', noise, [0, 1, 33, 65536, 1 << 20]],
  ['song', song, [0, 33, 65536, 1 << 20]],
  ['games', games, [0, 1, 31, 32, 33, 2000]],
  ['invisible', invisible, [0, 1, 33, 4000]],
  ['glyph', glyph, [0, 1, 33, 65535 - 400]],
  ['twin', twin, [0, 33, 65537, 1 << 20, 10 << 20]],
  ['sheet', sheet, [0, 1, 33, 65536]],
  ['fasta', fasta, [0, 1, 33, 65537, 1 << 20]],
  ['tune', tune, [0, 1, 33, 20000]],
]

describe('transforms', () => {
  for (const [name, c, sizes] of CASES) {
    it(`${name}: round-trips ${sizes.join(', ')} B and the vault still opens`, async () => {
      for (const n of sizes) {
        const { data, vault } = await vaultOf(n)
        const out = await c.encode(vault, { fileName: 'x.bin' })
        const def = transforms().find((t) => t.id === name)!
        for (const i of toInputs(out)) expect(def.sniff(i), `${name} sniff at ${n} B`).toBe(true)
        const back = await c.decode(toInputs(out))
        expect(back.length).toBe(vault.length)
        expect(back).toEqual(vault)
        if (n === sizes[1]) {
          const { parts } = await decryptVault(back, { fileKey: key })
          expect(concat(parts as Uint8Array[]).subarray(0)).toEqual(data)
        }
      }
    })
    it(`${name}: a cut-off copy fails cleanly`, async () => {
      const { vault } = await vaultOf(3000)
      const out = await c.encode(vault, { fileName: 'x.bin' })
      const keep = name === 'song' ? 0.008 : 0.6 // the song's data sits in its first seconds
      const ins = toInputs(out).map((i) =>
        i.kind === 'text' ? { ...i, text: Array.from(i.text).slice(0, Math.floor(Array.from(i.text).length * keep)).join('') } : { ...i, bytes: i.bytes.subarray(0, Math.floor(i.bytes.length * keep)) },
      )
      expect(['damaged', 'not-mirage', 'missing-piece']).toContain(await code(() => c.decode(ins)))
    })
  }

  it('photo keeps the cover picture visible (only low bits change)', async () => {
    const w = 64, h = 48
    const px = new Uint8Array(w * h * 4).map((_, i) => (i * 7) & 255)
    const { vault } = await vaultOf(100)
    const out = await photo.encode(vault, { fileName: 'x', pixels: { width: w, height: h, data: px } })
    const r = decodePng(out.files[0].data)
    for (let i = 0; i < w * h; i++) for (let c = 0; c < 3; c++) expect(Math.abs(r.data[i * 3 + c] - px[i * 4 + c])).toBeLessThan(4)
    expect(await photo.decode(toInputs(out))).toEqual(vault)
  })
  it('photo refuses a cover that is too small', async () => {
    const { vault } = await vaultOf(5000)
    expect(await code(() => photo.encode(vault, { fileName: 'x', pixels: { width: 10, height: 10, data: new Uint8Array(400) } }))).toBe('too-big')
  })
  it('png decoder handles every filter type (RGBA)', () => {
    const r = { width: 7, height: 5, channels: 4 as const, data: randomBytes(140) }
    expect(decodePng(encodePng(r)).data).toEqual(r.data)
  })
  it('twin: one share alone asks for the other', async () => {
    const { vault } = await vaultOf(100)
    const out = await twin.encode(vault, { fileName: 'x' })
    expect(await code(() => twin.decode(toInputs(out).slice(1)))).toBe('missing-piece')
    expect(await twin.decode(toInputs(out).reverse())).toEqual(vault)
  })
  it('invisible: the message shows only the cover text', async () => {
    const { vault } = await vaultOf(50)
    const out = await invisible.encode(vault, { fileName: 'x', coverText: 'lunch at 1?' })
    expect(out.text!.replace(/[\uFE00-\uFE0F]|[\u{E0100}-\u{E01EF}]/gu, '')).toBe('lunch at 1?')
  })
  it('a plain PNG or random text is not mistaken for a disguise', async () => {
    const png = encodePng({ width: 30, height: 30, channels: 3, data: randomBytes(2700) })
    expect(await code(() => photo.decode([{ kind: 'file', name: 'a.png', type: 'image/png', bytes: png }]))).toBe('not-mirage')
    expect(await code(() => glyph.decode([{ kind: 'text', text: '你好世界今天天气很好我们去公园散步吧' }]))).toBe('not-mirage')
  })
})

describe('song with the sender’s own audio', () => {
  it('is recognised and opens whatever its size bytes are (a 234 KB photo)', async () => {
    const { data, vault } = await vaultOf(234_559)
    const tone = new Float32Array(44100).map((_, i) => 0.3 * Math.sin((2 * Math.PI * 220 * i) / 44100))
    const out = await song.encode(vault, { fileName: 'IMG.jpg', audio: { rate: 44100, channels: [tone, tone] } })
    const input = toInputs(out)[0]
    // Bytes 4–7 (the RIFF size) are not valid UTF-8 here; the sniff must not care.
    expect(input.kind === 'file' && [...input.bytes.subarray(4, 8)]).toEqual([0xd4, 0x9b, 0x1d, 0x00])
    expect(transforms().find((t) => t.id === 'song')!.sniff(input)).toBe(true)
    const back = await song.decode([input])
    const { parts } = await decryptVault(back, { fileKey: key })
    expect(concat(parts as Uint8Array[])).toEqual(data)
  })
})
