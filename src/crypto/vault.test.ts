import { describe, expect, it } from 'vitest'
import { concat, randomBytes } from '../lib/bytes'
import { MirageError } from '../lib/errors'
import { decryptVault, encryptVault, inspectVault, newFileKey, vaultSize } from './vault'
import { makePacket, packetKey, packetValid } from './keypacket'

const FAST_ARGON = { memoryKiB: 8 * 1024, iterations: 1, parallelism: 1 }
const meta = (size: number) => ({ name: 'test.bin', type: 'application/octet-stream', size })

async function roundTrip(data: Uint8Array, compress = false) {
  const key = newFileKey()
  const parts = await encryptVault(data, meta(data.length), { kind: 'key', fileKey: key, carrierId: 4 }, { compress })
  const vault = concat(parts)
  const out = await decryptVault(vault, { fileKey: key })
  return { vault, out: concat(out.parts), meta: out.meta, key }
}

async function expectCode(p: Promise<unknown>, code: string) {
  try {
    await p
  } catch (e) {
    expect(e).toBeInstanceOf(MirageError)
    expect((e as MirageError).code).toBe(code)
    return
  }
  throw new Error(`expected ${code}`)
}

describe('vault', () => {
  const sizes = [0, 1, 31, 32, 33, 65535, 65536, 65537, 1_000_000, 10_000_000]
  for (const n of sizes) {
    it(`round-trips ${n} bytes`, async () => {
      const data = randomBytes(n)
      const { vault, out, meta: m } = await roundTrip(data)
      expect(out).toEqual(data)
      expect(m.name).toBe('test.bin')
      const metaLen = JSON.stringify({ v: 1, name: 'test.bin', type: 'application/octet-stream', size: n }).length
      expect(vault.length).toBe(vaultSize(n, metaLen, false))
    })
  }

  it('round-trips with compression', async () => {
    const text = new TextEncoder().encode('hello mirage '.repeat(50_000))
    const { vault, out } = await roundTrip(text, true)
    expect(out).toEqual(text)
    expect(vault.length).toBeLessThan(text.length / 10)
  })

  it('round-trips a Blob input', async () => {
    const data = randomBytes(300_000)
    const key = newFileKey()
    const parts = await encryptVault(new Blob([data as BlobPart]), meta(data.length), { kind: 'key', fileKey: key, carrierId: 1 })
    const out = await decryptVault(new Blob(parts as BlobPart[]), { fileKey: key })
    expect(concat(out.parts)).toEqual(data)
  })

  it('keeps the note and records the carrier', async () => {
    const key = newFileKey()
    const parts = await encryptVault(new Uint8Array([1, 2, 3]), { ...meta(3), note: 'for you' }, { kind: 'key', fileKey: key, carrierId: 7 })
    const vault = concat(parts)
    expect(inspectVault(vault)).toMatchObject({ carrierId: 7, password: false })
    expect((await decryptVault(vault, { fileKey: key })).meta.note).toBe('for you')
    // filename must not appear in plaintext
    expect(new TextDecoder().decode(vault).includes('test.bin')).toBe(false)
  })

  it('fails with wrong-key on a different key', async () => {
    const { vault } = await roundTrip(randomBytes(1000))
    await expectCode(decryptVault(vault, { fileKey: newFileKey() }), 'wrong-key')
  })

  it('fails with damaged on one flipped payload byte', async () => {
    const { vault, key } = await roundTrip(randomBytes(200_000))
    for (const pos of [80, 70_000, vault.length - 1]) {
      const bad = vault.slice()
      bad[pos] ^= 1
      await expectCode(decryptVault(bad, { fileKey: key }), 'damaged')
    }
  })

  it('fails with wrong-key on a flipped header byte', async () => {
    const { vault, key } = await roundTrip(randomBytes(100))
    const bad = vault.slice()
    bad[12] ^= 1
    await expectCode(decryptVault(bad, { fileKey: key }), 'wrong-key')
  })

  it('fails when truncated', async () => {
    const { vault, key } = await roundTrip(randomBytes(200_000))
    // cut at a chunk boundary and mid-chunk
    const headerLen = 58
    for (const cut of [headerLen + 65552, headerLen + 65552 * 2, vault.length - 5, 30]) {
      await expectCode(decryptVault(vault.slice(0, cut), { fileKey: key }), 'damaged')
    }
  })

  it('fails when chunks are reordered', async () => {
    const { vault, key } = await roundTrip(randomBytes(200_000))
    const h = 58
    const C = 65552
    const swapped = concat([vault.slice(0, h), vault.slice(h + C, h + 2 * C), vault.slice(h, h + C), vault.slice(h + 2 * C)])
    await expectCode(decryptVault(swapped, { fileKey: key }), 'damaged')
  })

  it('rejects non-mirage input', async () => {
    await expectCode(decryptVault(new TextEncoder().encode('just some text here, longer than the header'), { fileKey: newFileKey() }), 'not-mirage')
  })

  it('works with a password', async () => {
    const data = randomBytes(5000)
    const parts = await encryptVault(data, meta(data.length), { kind: 'password', password: 'correct horse battery staple', argon: FAST_ARGON })
    const vault = concat(parts)
    expect(inspectVault(vault)).toMatchObject({ password: true, carrierId: 255 })
    const out = await decryptVault(vault, { password: '  correct horse battery staple ' })
    expect(concat(out.parts)).toEqual(data)
    await expectCode(decryptVault(vault, { password: 'wrong horse' }), 'wrong-key')
    await expectCode(decryptVault(vault, { fileKey: newFileKey() }), 'missing-piece')
  })

  it('uses real Argon2id defaults (64 MiB, t=3)', async () => {
    const parts = await encryptVault(new Uint8Array([9]), meta(1), { kind: 'password', password: 'pw' })
    const vault = concat(parts)
    expect(new DataView(vault.buffer).getUint32(26, true)).toBe(65536)
    expect(vault[30]).toBe(3)
    expect(concat((await decryptVault(vault, { password: 'pw' })).parts)).toEqual(new Uint8Array([9]))
  })
})

describe('key packet', () => {
  it('validates and detects corruption', () => {
    const k = newFileKey()
    const p = makePacket(k)
    expect(p.length).toBe(36)
    expect(packetValid(p)).toBe(true)
    expect(packetKey(p)).toEqual(k)
    const bad = p.slice()
    bad[3] ^= 4
    expect(packetValid(bad)).toBe(false)
  })
})
