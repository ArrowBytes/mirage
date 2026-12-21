/**
 * Frozen files from format version 1. They must keep opening forever.
 * Regenerate only for a NEW version (never overwrite): GEN_FIXTURES=1 npx vitest run src/crypto/fixtures.test.ts
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { concat, fromB64url, fromUtf8, toB64url, utf8 } from '../lib/bytes'
import { decryptVault, encryptVault } from './vault'

const DIR = join(import.meta.dirname, 'fixtures')
const TEXT = 'Mirage format v1 fixture. If you can read this, old files still open.\n'

if (process.env.GEN_FIXTURES) {
  it('generates v1 fixtures', async () => {
    const key = new Uint8Array(32).map((_, i) => i * 7 + 1)
    const meta = { name: 'fixture.txt', type: 'text/plain', size: utf8(TEXT).length, note: 'hello from v1' }
    const k = await encryptVault(utf8(TEXT), meta, { kind: 'key', fileKey: key, carrierId: 1 }, { compress: true })
    writeFileSync(join(DIR, 'v1-key.mirage'), concat(k as Uint8Array[]))
    const p = await encryptVault(utf8(TEXT), meta, { kind: 'password', password: 'correct horse battery staple', argon: { memoryKiB: 8 * 1024, iterations: 1, parallelism: 1 } }, { compress: false })
    writeFileSync(join(DIR, 'v1-password.mirage'), concat(p as Uint8Array[]))
    writeFileSync(join(DIR, 'v1.json'), JSON.stringify({ key: toB64url(key), password: 'correct horse battery staple', text: TEXT }, null, 2))
  })
}

describe('format v1 fixtures', () => {
  const cfg = existsSync(join(DIR, 'v1.json')) ? JSON.parse(readFileSync(join(DIR, 'v1.json'), 'utf8')) : null
  it('fixtures exist', () => expect(cfg).not.toBeNull())
  it('key-locked v1 file still opens', async () => {
    const { meta, parts } = await decryptVault(new Uint8Array(readFileSync(join(DIR, 'v1-key.mirage'))), { fileKey: fromB64url(cfg.key) })
    expect(meta.name).toBe('fixture.txt')
    expect(meta.note).toBe('hello from v1')
    expect(fromUtf8(concat(parts as Uint8Array[]))).toBe(cfg.text)
  })
  it('password-locked v1 file still opens', async () => {
    const { parts } = await decryptVault(new Uint8Array(readFileSync(join(DIR, 'v1-password.mirage'))), { password: cfg.password })
    expect(fromUtf8(concat(parts as Uint8Array[]))).toBe(cfg.text)
  })
})
