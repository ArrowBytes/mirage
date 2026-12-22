import { expect, test, type Page } from '@playwright/test'
import { download, expectUnlocked, pieceText, receive, startSend } from './helpers.ts'

// Every main screen must fit a phone without scrolling.
// Runs on the iPhone project at its own size (393×659 visible) and at a common Android size.
const SIZES = [
  { name: 'iPhone 15', width: 393, height: 659 },
  { name: 'Android 360', width: 360, height: 640 },
]

async function fits(page: Page, where: string, over: string[]) {
  await page.waitForTimeout(500) // let the step transition finish
  const [sh, ih] = await page.evaluate(() => [document.documentElement.scrollHeight, innerHeight])
  if (sh > ih + 1) over.push(`${where}: ${sh - ih}px too tall`)
}

async function walk(page: Page, apps: string[], pick: RegExp | null, tag: string, over: string[]) {
  await page.goto('/')
  await fits(page, `${tag} home`, over)
  await startSend(page, 'sunset.png', apps)
  await fits(page, `${tag} mode`, over)
  if (pick) await page.getByRole('button', { name: /^Transform it/ }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await fits(page, `${tag} method`, over)
  if (pick) {
    await page.getByRole('button', { name: 'See all methods' }).click()
    await page.getByRole('dialog').getByRole('button', { name: pick }).click()
  }
  await page.getByRole('button', { name: /^Use / }).click()
  await fits(page, `${tag} lock`, over)
  await page.getByRole('button', { name: 'Lock it' }).click()
  await page.waitForTimeout(1200)
  await fits(page, `${tag} locking`, over)
  await page.getByRole('button', { name: 'Skip animation' }).click({ timeout: 30_000 }).catch(() => {})
  await expect(page.getByRole('heading', { name: 'Ready to send.' })).toBeVisible({ timeout: 40_000 })
  await fits(page, `${tag} result`, over)
  const file = await download(page, 0)
  const key = await pieceText(page, 1)
  await receive(page, [file], [key])
  await expect(page.getByRole('button', { name: 'Unlock' })).toBeEnabled({ timeout: 20_000 })
  await fits(page, `${tag} receive`, over)
  await expectUnlocked(page, 'sunset.png')
  await fits(page, `${tag} unlocked`, over)
}

const FLOWS = [
  { tag: 'emoji key', apps: ['WhatsApp', 'Instagram'], pick: null },
  { tag: 'default key', apps: ['Email', 'Telegram'], pick: null },
  { tag: 'photo disguise', apps: ['Email', 'Drive'], pick: /^Hidden in a photo/ },
]
for (const s of SIZES) {
  for (const f of FLOWS) {
    test(`fits ${s.name} without scrolling: ${f.tag}`, async ({ page }, info) => {
      test.skip(info.project.name !== 'iphone-webkit', 'phone layout check')
      test.setTimeout(120_000)
      await page.setViewportSize({ width: s.width, height: s.height })
      const over: string[] = []
      await walk(page, f.apps, f.pick, `${s.name} ${f.tag}`, over)
      expect(over, 'screens that need scrolling').toEqual([])
    })
  }
}

test('home screen fits a phone even with the longest fact', async ({ page }, info) => {
  test.skip(info.project.name !== 'iphone-webkit', 'phone layout check')
  for (const s of SIZES) {
    await page.setViewportSize({ width: s.width, height: s.height })
    await page.goto('/')
    // Step through every fact; the page must never need scrolling.
    const next = page.getByRole('button', { name: 'Next fact' }).last()
    for (let i = 0; i < 44; i++) {
      const [sh, ih] = await page.evaluate(() => [document.documentElement.scrollHeight, innerHeight])
      expect(sh, `${s.name}, fact ${i + 1}`).toBeLessThanOrEqual(ih + 1)
      await next.click()
    }
  }
})

test('facts rotate, pause, and never repeat within a round', async ({ page }) => {
  await page.clock.install()
  await page.goto('/')
  const facts = page.getByRole('region', { name: 'Cryptography facts' }).filter({ visible: true })
  const text = () => facts.locator('p').nth(1).textContent()
  const seen = new Set([await text()])
  for (let i = 0; i < 5; i++) {
    await page.clock.runFor(10_500)
    seen.add(await text())
  }
  expect(seen.size).toBe(6)
  await facts.getByRole('button', { name: 'Pause facts' }).click()
  await page.mouse.move(0, 0)
  const before = await text()
  await page.clock.runFor(30_000)
  expect(await text()).toBe(before)
  await expect(facts.getByRole('button', { name: 'Resume facts' })).toBeVisible()
})

// Every key form and disguise: the locking animation and the result screen must fit too.
const ALL: { name: RegExp; transform: boolean }[] = [
  ...['Chess game', 'Word phrase', 'Emoji line', 'QR code', 'Deck of cards', 'Rubik', 'I Ching', 'DNA strand', 'Melody'].map((n) => ({ name: new RegExp(`^${n}`), transform: false })),
  ...['Hidden in a photo', 'Noise art', 'Hidden in a song', 'Chess games', 'Invisible text', 'Glyph text', 'Twin shares', 'Expenses spreadsheet', 'DNA sequence file', 'Whole-file melody'].map((n) => ({ name: new RegExp(`^${n}`), transform: true })),
]
for (const s of SIZES) {
  test(`every method's locking and result screens fit ${s.name}`, async ({ page }, info) => {
    test.skip(info.project.name !== 'iphone-webkit', 'phone layout check')
    test.setTimeout(600_000)
    await page.setViewportSize({ width: s.width, height: s.height })
    const over: string[] = []
    for (const m of ALL) {
      await startSend(page, 'notes.txt', ['Email', 'Drive'])
      if (m.transform) await page.getByRole('button', { name: /^Transform it/ }).click()
      await page.getByRole('button', { name: 'Continue' }).click()
      await page.getByRole('button', { name: 'See all methods' }).click()
      await page.getByRole('dialog').getByRole('button', { name: m.name }).click()
      await page.getByRole('button', { name: /^Use / }).click()
      await fits(page, `${m.name.source} lock`, over)
      await page.getByRole('button', { name: 'Lock it' }).click()
      await page.waitForTimeout(2500)
      await fits(page, `${m.name.source} locking`, over)
      await page.getByRole('button', { name: 'Skip animation' }).click({ timeout: 30_000 }).catch(() => {})
      await expect(page.getByRole('heading', { name: 'Ready to send.' })).toBeVisible({ timeout: 40_000 })
      await fits(page, `${m.name.source} result`, over)
    }
    expect(over, 'screens that need scrolling').toEqual([])
  })
}
