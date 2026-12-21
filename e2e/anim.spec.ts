import { test } from '@playwright/test'
import { shot, startSend } from './helpers.ts'

// Screenshots of each new carrier's animation mid-play (visual check only).
for (const m of ['Deck of cards', 'Rubik’s cube', 'I Ching', 'DNA strand', 'Melody']) {
  test(`animation ${m}`, async ({ page }) => {
    test.skip(!process.env.ANIM, 'visual check only')
    await startSend(page, 'notes.txt', ['Telegram'])
    await page.getByRole('button', { name: 'Continue' }).click()
    await page.getByRole('button', { name: 'See all methods' }).click()
    await page.getByRole('dialog').getByRole('button', { name: new RegExp(`^${m}`) }).click()
    await page.getByRole('button', { name: /^Use / }).click()
    await page.getByRole('button', { name: /^Lock/ }).click()
    await page.waitForTimeout(3500)
    await shot(page, `anim-${m.split(' ')[0].replace('’s', '')}`)
  })
}
