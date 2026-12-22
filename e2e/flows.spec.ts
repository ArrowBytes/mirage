import { expect, test } from '@playwright/test'
import { chooseKey, disguise, download, expectUnlocked, FIX, finishLock, guardNetwork, pieceText, receive, shot, startSend } from './helpers.ts'

const PW = 'the waiter who sang to us'

test.describe('disguise + your own password', () => {
  test('photo with a password: one file, unlocks with the password, wrong one fails', async ({ page }) => {
    const check = guardNetwork(page)
    await startSend(page, 'notes.txt', ['WhatsApp'])
    await disguise(page, undefined, async (p) => {
      await expect(p.locator('#outname')).toHaveValue('Desert at dusk')
      await p.locator('#outname').fill('Dinner at Luigi’s')
    })
    await expect(page.getByRole('radio', { name: 'Password' })).toBeChecked()
    await chooseKey(page, { password: PW })
    await page.getByRole('switch', { name: 'Add a note for your friend' }).click()
    await page.getByRole('textbox', { name: 'Note for your friend' }).fill('see you at 7')
    await shot(page, 'lock-password')
    await finishLock(page)
    await shot(page, 'result-password')
    const photo = await download(page, 0)
    expect(photo.name).toBe('Dinner at Luigi’s.png')
    await receive(page, [photo], [])
    await expect(page.getByRole('heading', { name: 'Type the password.' })).toBeVisible()
    await page.getByLabel('Password').fill('wrong password here')
    await page.getByRole('button', { name: 'Unlock' }).click()
    await expect(page.getByRole('alert')).toContainText('password', { timeout: 20_000 })
    await expectUnlocked(page, 'notes.txt', PW)
    await expect(page.getByText('see you at 7')).toBeVisible()
    check()
  })

  test('screenshot-style name, and passwords shorter than 8 characters are refused', async ({ page }) => {
    await startSend(page, 'sunset.png', ['Drive'])
    await disguise(page, 'Hidden in a photo', async (p) => {
      await p.getByRole('button', { name: 'Screenshot' }).click()
      await expect(p.locator('#outname')).toHaveValue(/^Screenshot \d{4}-\d{2}-\d{2} at \d{2}\.\d{2}\.\d{2}$/)
    })
    await chooseKey(page, { password: 'short' })
    await expect(page.getByRole('button', { name: 'Lock it' })).toBeDisabled()
    await chooseKey(page, { password: PW })
    await finishLock(page)
    const photo = await download(page, 0)
    expect(photo.name).toMatch(/^Screenshot \d{4}-\d{2}-\d{2} at \d{2}\.\d{2}\.\d{2}\.png$/)
    await receive(page, [photo], [])
    await expectUnlocked(page, 'sunset.png', PW)
  })

  test('suggested password works too', async ({ page }) => {
    await startSend(page, 'notes.txt', ['Email'])
    await disguise(page, 'Hidden in a song')
    await page.getByRole('button', { name: /Suggest one/ }).click()
    await expect(page.locator('#pw')).toHaveValue(/^[a-z]+(-[a-z]+){4}$/)
    const pw = await page.locator('#pw').inputValue()
    await finishLock(page)
    const song = await download(page, 0)
    expect(song.name).toBe('Ambient.wav')
    await receive(page, [song], [])
    await expectUnlocked(page, 'notes.txt', pw)
  })
})

test.describe('every disguise round-trips', () => {
  for (const m of [
    { method: 'Hidden in a photo', id: 'photo', out: 'file' },
    { method: 'Noise art', id: 'noise', out: 'file' },
    { method: 'Hidden in a song', id: 'song', out: 'file' },
    { method: 'Chess games', id: 'games', out: 'file' },
    { method: 'Invisible text', id: 'invisible', out: 'text' },
    { method: 'Glyph text', id: 'glyph', out: 'text' },
    { method: 'Expenses spreadsheet', id: 'sheet', out: 'file' },
    { method: 'DNA sequence file', id: 'fasta', out: 'file' },
    { method: 'Whole-file melody', id: 'tune', out: 'file' },
  ]) {
    test(`${m.method} round-trip`, async ({ page }) => {
      const check = guardNetwork(page)
      await startSend(page, 'notes.txt', ['Email'])
      await disguise(page, m.method)
      await chooseKey(page, { password: PW })
      await finishLock(page)
      await shot(page, `result-${m.id}`)
      const files = []
      const texts = []
      if (m.out === 'file') {
        const f = await download(page, 0)
        expect(f.name).not.toMatch(/[0-9a-f]{6}|locked|\.bin$/)
        files.push(f)
      } else texts.push(await pieceText(page, 0))
      await receive(page, files, texts)
      await expectUnlocked(page, 'notes.txt', PW)
      check()
    })
  }

  test('twin shares are no longer offered (but still open)', async ({ page }) => {
    await startSend(page, 'notes.txt', ['Email'])
    await page.getByRole('button', { name: 'See all disguises' }).click()
    await expect(page.getByRole('dialog').getByRole('button', { name: /^Twin shares/ })).toHaveCount(0)
  })
})

test.describe('disguise + a fun key instead of a password', () => {
  for (const k of ['Chess game', 'Word phrase', 'Emoji line', 'Deck of cards', 'Rubik’s cube', 'I Ching', 'DNA strand']) {
    test(`${k} key round-trip`, async ({ page }) => {
      const check = guardNetwork(page)
      await startSend(page, 'sunset.png', ['WhatsApp', 'Telegram'])
      await disguise(page)
      await chooseKey(page, { carrier: k })
      await finishLock(page)
      const photo = await download(page, 0)
      await receive(page, [photo], [await pieceText(page, 1)])
      await expectUnlocked(page, 'sunset.png')
      check()
    })
  }

  test('melody key (from its WAV)', async ({ page }) => {
    await startSend(page, 'notes.txt', ['Telegram'])
    await disguise(page)
    await chooseKey(page, { carrier: 'Melody' })
    await finishLock(page)
    const photo = await download(page, 0)
    const wav = await download(page, 1, /WAV|melody\.wav/)
    await receive(page, [photo, wav], [])
    await expectUnlocked(page, 'notes.txt')
  })

  test('QR code key (scanned from the PNG)', async ({ page }) => {
    await startSend(page, 'notes.txt', ['Drive'])
    await disguise(page)
    await chooseKey(page, { carrier: 'QR code' })
    await finishLock(page)
    const photo = await download(page, 0)
    const qr = await download(page, 1)
    await receive(page, [photo, qr], [])
    await expectUnlocked(page, 'notes.txt')
  })

  test('link key opens the receiver with the key filled in', async ({ page }) => {
    await startSend(page, 'notes.txt', ['Telegram', 'WhatsApp'])
    await disguise(page)
    await chooseKey(page, { link: true })
    await finishLock(page)
    const photo = await download(page, 0)
    const link = await pieceText(page, 1)
    expect(link).toContain('/#k=')
    await page.goto(link.replace(/^https?:\/\/[^/]+/, ''))
    await expect(page).not.toHaveURL(/#k=/)
    await page.locator('input[type=file][multiple]').setInputFiles(photo.path)
    await expectUnlocked(page, 'notes.txt')
  })

  test('receiver points at a typo in the word key', async ({ page }) => {
    await startSend(page, 'notes.txt', ['Email'])
    await disguise(page)
    await chooseKey(page, { carrier: 'Word phrase' })
    await finishLock(page)
    const photo = await download(page, 0)
    const words = (await pieceText(page, 1)).split(' ')
    words[5] = words[5].slice(0, -1) + (words[5].endsWith('a') ? 'e' : 'a')
    await receive(page, [photo], [words.join(' ')])
    await expect(page.getByText(/word 6/)).toBeVisible({ timeout: 20_000 })
  })

  test('receiver asks only for the piece still missing, and clears old mistakes', async ({ page }) => {
    await startSend(page, 'notes.txt', ['Email'])
    await disguise(page)
    await chooseKey(page, { carrier: 'Word phrase' })
    await finishLock(page)
    const photo = await download(page, 0)
    const words = await pieceText(page, 1)
    await receive(page, [photo], [])
    await expect(page.getByRole('heading', { name: 'Now add the key.' })).toBeVisible()
    await expect(page.getByRole('button', { name: /Choose files|Choose the locked file/ })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Unlock' })).toHaveCount(0)
    await page.locator('#paste').fill('hello there')
    await page.getByRole('button', { name: 'Add text' }).click()
    await expect(page.getByRole('alert')).toContainText('didn’t recognise')
    await page.locator('#paste').fill(words)
    await page.getByRole('button', { name: 'Add text' }).click()
    await expect(page.getByRole('heading', { name: 'Ready to unlock.' })).toBeVisible()
    await expect(page.getByRole('alert')).toHaveCount(0)
    await expect(page.locator('#paste')).toHaveCount(0)
    await expectUnlocked(page, 'notes.txt')
  })
})

test('your own cover photo: the name follows it', async ({ page }) => {
  await startSend(page, 'notes.txt', ['Drive'])
  await disguise(page, 'Hidden in a photo', async (p) => {
    await p.locator('input[type=file][accept="image/*"]').setInputFiles(FIX('sunset.png'))
    await expect(p.getByText('sunset.png')).toBeVisible()
    await expect(p.locator('#outname')).toHaveValue('sunset')
  })
  await chooseKey(page, { password: PW })
  await finishLock(page)
  const photo = await download(page, 0)
  expect(photo.name).toBe('sunset.png')
  await receive(page, [photo], [])
  await expectUnlocked(page, 'notes.txt', PW)
})

test('your own MP3: a photo becomes a song', async ({ page }) => {
  await startSend(page, 'sunset.png', ['Drive'])
  await disguise(page, 'Hidden in a song', async (p) => {
    await p.locator('input[type=file][accept^="audio"]').setInputFiles(FIX('tone.mp3'))
    await expect(p.getByText('tone.mp3')).toBeVisible()
  })
  await chooseKey(page, { password: PW })
  await finishLock(page)
  const song = await download(page, 0)
  expect(song.name).toBe('tone.wav')
  await receive(page, [song], [])
  await expectUnlocked(page, 'sunset.png', PW)
})

test('too big to disguise: falls back to a .mirage file with a key', async ({ page }) => {
  test.setTimeout(120_000)
  const big = Buffer.alloc(30 * 1024 * 1024, 7)
  await page.goto('/')
  await page.locator('main input[type=file]').setInputFiles({ name: 'big.bin', mimeType: 'application/octet-stream', buffer: big })
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: /^Drive/ }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('heading', { name: 'Too big to disguise.' })).toBeVisible()
  await page.getByRole('button', { name: 'Lock it as a .mirage file' }).click()
  await page.getByRole('button', { name: /^Use / }).click()
  await finishLock(page)
  const vault = await download(page, 0)
  expect(vault.name).toBe('Locked file.mirage')
  const qr = await download(page, 1)
  await receive(page, [vault, qr], [])
  await expectUnlocked(page, 'big.bin')
})

test('reduced motion still completes the flow', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce', acceptDownloads: true, baseURL: process.env.BASE_URL ?? 'http://localhost:4173' })
  const page = await ctx.newPage()
  await startSend(page, 'notes.txt', ['Email'])
  await disguise(page)
  await chooseKey(page, { password: PW })
  await page.getByRole('button', { name: 'Lock it' }).click()
  await expect(page.getByRole('heading', { name: 'Ready to send.' })).toBeVisible({ timeout: 30_000 })
  await ctx.close()
})
