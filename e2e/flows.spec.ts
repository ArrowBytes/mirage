import { expect, test } from '@playwright/test'
import { FIX, download, expectUnlocked, finishLock, guardNetwork, pieceText, receive, shot, startSend } from './helpers.ts'

test.describe('Mode A: send securely', () => {
  for (const m of [
    { method: 'Chess game', apps: ['WhatsApp', 'Telegram'] },
    { method: 'Word phrase', apps: ['Email', 'Discord'] },
    { method: 'Emoji line', apps: ['WhatsApp', 'Instagram'] },
  ]) {
    test(`${m.method} key round-trip`, async ({ page }) => {
      const check = guardNetwork(page)
      await startSend(page, 'sunset.png', m.apps)
      await page.getByRole('button', { name: 'Continue' }).click() // mode
      const pick = page.getByRole('button', { name: new RegExp(`^${m.method}`) })
      if (await pick.count()) await pick.first().click()
      await shot(page, `method-${m.method}`)
      await page.getByRole('button', { name: /^Use / }).click()
      await finishLock(page)
      await shot(page, `result-${m.method}`)
      const vault = await download(page, 0)
      expect(vault.name).toMatch(/^locked-[0-9a-f]{6}\.mirage$/)
      const key = await pieceText(page, 1)
      await receive(page, [vault], [key])
      await shot(page, `receive-${m.method}`)
      await expectUnlocked(page, 'sunset.png')
      await shot(page, `reveal-${m.method}`)
      check()
    })
  }

  for (const m of [
    { method: 'Deck of cards', id: 'cards' },
    { method: 'Rubik’s cube', id: 'cube' },
    { method: 'I Ching', id: 'iching' },
    { method: 'DNA strand', id: 'dna' },
    { method: 'Melody', id: 'melody' },
  ]) {
    test(`${m.method} key round-trip (from the gallery)`, async ({ page }) => {
      const check = guardNetwork(page)
      await startSend(page, 'notes.txt', ['Telegram'])
      await page.getByRole('button', { name: 'Continue' }).click()
      await page.getByRole('button', { name: 'See all methods' }).click()
      await page.getByRole('dialog').getByRole('button', { name: new RegExp(`^${m.method}`) }).click()
      await page.getByRole('button', { name: /^Use / }).click()
      await finishLock(page)
      await shot(page, `result-${m.id}`)
      const vault = await download(page, 0)
      if (m.id === 'melody') {
        const wav = await download(page, 1, /melody\.wav/)
        await receive(page, [vault, wav], [])
      } else {
        await receive(page, [vault], [await pieceText(page, 1)])
      }
      await expectUnlocked(page, 'notes.txt')
      check()
    })
  }

  test('QR code key round-trip (scanned from the PNG)', async ({ page }) => {
    await startSend(page, 'sunset.png', ['Drive'])
    await page.getByRole('button', { name: 'Continue' }).click()
    await page.getByRole('button', { name: /^Use QR code/ }).click()
    await finishLock(page)
    const vault = await download(page, 0)
    const qr = await download(page, 1)
    await receive(page, [vault, qr], [])
    await expectUnlocked(page, 'sunset.png')
  })

  test('password lock round-trip, wrong password fails', async ({ page }) => {
    await startSend(page, 'notes.txt', ['Email'])
    await page.getByRole('button', { name: 'Continue' }).click()
    await page.getByRole('button', { name: /^Use / }).click()
    await page.getByRole('radio', { name: 'Password' }).click()
    await page.getByRole('button', { name: /Make one for me/ }).click()
    await expect(page.locator('#pw')).toHaveValue(/^[a-z]+(-[a-z]+){4}$/)
    const pw = await page.locator('#pw').inputValue()
    expect(pw.split('-')).toHaveLength(5)
    await page.getByRole('switch', { name: 'Add a note for your friend' }).click()
    await page.getByRole('textbox', { name: 'Note for your friend' }).fill('see you at 7')
    await finishLock(page)
    const vault = await download(page, 0)
    await receive(page, [vault], [])
    await page.getByLabel('Password').fill('wrong-password-here')
    await page.getByRole('button', { name: 'Unlock' }).click()
    await expect(page.getByRole('alert')).toContainText('password', { timeout: 20_000 })
    await expectUnlocked(page, 'notes.txt', pw)
    await expect(page.getByText('see you at 7')).toBeVisible()
  })

  test('link key opens the receiver with the key filled in', async ({ page }) => {
    await startSend(page, 'notes.txt', ['Telegram', 'WhatsApp'])
    await page.getByRole('button', { name: 'Continue' }).click()
    await page.getByRole('button', { name: /^Use / }).click()
    await page.getByRole('radio', { name: 'Link' }).click()
    await finishLock(page)
    const vault = await download(page, 0)
    const link = await pieceText(page, 1)
    expect(link).toContain('/#k=')
    await page.goto(link.replace(/^https?:\/\/[^/]+/, ''))
    await expect(page).not.toHaveURL(/#k=/)
    await page.locator('input[type=file][multiple]').setInputFiles(vault.path)
    await expectUnlocked(page, 'notes.txt')
  })
})

test('receiver points at a typo in the word key', async ({ page }) => {
  await startSend(page, 'notes.txt', ['Email'])
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: /^Use word phrase/ }).click()
  await finishLock(page)
  const vault = await download(page, 0)
  const words = (await pieceText(page, 1)).split(' ')
  words[5] = words[5].slice(0, -1) + (words[5].endsWith('a') ? 'e' : 'a')
  await receive(page, [vault], [words.join(' ')])
  await expect(page.getByText(/word 6/)).toBeVisible({ timeout: 20_000 })
})

test('receiver asks only for the piece still missing, and clears old mistakes', async ({ page }) => {
  await startSend(page, 'notes.txt', ['Email'])
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: /^Use word phrase/ }).click()
  await finishLock(page)
  const vault = await download(page, 0)
  const words = await pieceText(page, 1)
  await receive(page, [vault], [])
  // After the file: no file drop zone, just the key.
  await expect(page.getByRole('heading', { name: 'Now add the key.' })).toBeVisible()
  await expect(page.getByRole('button', { name: /Choose files|Choose the locked file/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Unlock' })).toHaveCount(0)
  await page.locator('#paste').fill('hello there')
  await page.getByRole('button', { name: 'Add text' }).click()
  await expect(page.getByRole('alert')).toContainText('didn’t recognise')
  await page.locator('#paste').fill(words)
  await page.getByRole('button', { name: 'Add text' }).click()
  // Both pieces in: inputs and the old error are gone, Unlock is the one action.
  await expect(page.getByRole('heading', { name: 'Ready to unlock.' })).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.locator('#paste')).toHaveCount(0)
  await expectUnlocked(page, 'notes.txt')
})

test('reduced motion still completes the flow', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce', acceptDownloads: true, baseURL: process.env.BASE_URL ?? 'http://localhost:4173' })
  const page = await ctx.newPage()
  await startSend(page, 'notes.txt', ['Email'])
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: /^Use / }).click()
  await page.getByRole('button', { name: 'Lock it' }).click()
  await expect(page.getByRole('heading', { name: 'Ready to send.' })).toBeVisible({ timeout: 30_000 })
  await ctx.close()
})

test.describe('Mode B: transform the whole file', () => {
  for (const m of [
    { method: 'Hidden in a photo', id: 'photo', out: 'file' },
    { method: 'Noise art', id: 'noise', out: 'file' },
    { method: 'Hidden in a song', id: 'song', out: 'file' },
    { method: 'Chess games', id: 'games', out: 'file' },
    { method: 'Invisible text', id: 'invisible', out: 'text' },
    { method: 'Glyph text', id: 'glyph', out: 'text' },
    { method: 'Twin shares', id: 'twin', out: 'twin' },
    { method: 'Expenses spreadsheet', id: 'sheet', out: 'file' },
    { method: 'DNA sequence file', id: 'fasta', out: 'file' },
    { method: 'Whole-file melody', id: 'tune', out: 'file' },
  ]) {
    test(`${m.method} round-trip`, async ({ page }) => {
      const check = guardNetwork(page)
      await startSend(page, 'notes.txt', ['Email', 'WhatsApp'])
      await page.getByRole('button', { name: /^Transform it/ }).click()
      await page.getByRole('button', { name: 'Continue' }).click()
      await page.getByRole('button', { name: 'See all methods' }).click()
      await page.getByRole('dialog').getByRole('button', { name: new RegExp(`^${m.method}`) }).click()
      await page.getByRole('button', { name: /^Use / }).click()
      await shot(page, `lock-${m.id}`)
      await finishLock(page)
      await shot(page, `result-${m.id}`)
      const key = await pieceText(page, 1)
      const files = []
      const texts = [key]
      if (m.out === 'twin') files.push(await download(page, 0, /part-1/), await download(page, 0, /part-2/))
      else if (m.out === 'file') files.push(await download(page, 0))
      else texts.unshift(await pieceText(page, 0))
      await receive(page, files, texts)
      await expectUnlocked(page, 'notes.txt')
      check()
    })
  }
})

test('photo transform with your own cover photo', async ({ page }) => {
  await startSend(page, 'notes.txt', ['Drive'])
  await page.getByRole('button', { name: /^Transform it/ }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: 'See all methods' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /^Hidden in a photo/ }).click()
  await page.getByRole('button', { name: /^Use / }).click()
  await page.locator('input[type=file][accept="image/*"]').setInputFiles(FIX('sunset.png'))
  await expect(page.getByText('sunset.png')).toBeVisible()
  await finishLock(page)
  const photo = await download(page, 0)
  expect(photo.name).toMatch(/^IMG_\d{4}\.png$/)
  await receive(page, [photo], [await pieceText(page, 1)])
  await expectUnlocked(page, 'notes.txt')
})

test('song transform with your own MP3 (a photo becomes a song)', async ({ page }) => {
  await startSend(page, 'sunset.png', ['Drive'])
  await page.getByRole('button', { name: /^Transform it/ }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: 'See all methods' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /^Hidden in a song/ }).click()
  await page.getByRole('button', { name: /^Use / }).click()
  await page.locator('input[type=file][accept^="audio"]').setInputFiles(FIX('tone.mp3'))
  await expect(page.getByText('tone.mp3')).toBeVisible()
  await finishLock(page)
  const song = await download(page, 0)
  expect(song.name).toBe('song.wav')
  await receive(page, [song], [await pieceText(page, 1)])
  await expectUnlocked(page, 'sunset.png')
})
