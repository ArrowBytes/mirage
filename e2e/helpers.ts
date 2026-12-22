import { expect, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import path from 'node:path'

export const FIX = (f: string) => path.join(import.meta.dirname, 'fixtures', f)

export async function shot(page: Page, name: string) {
  const project = (page.context() as unknown as { _options?: { viewport?: { width: number } } })._options?.viewport?.width ?? 0
  await page.screenshot({ path: `e2e-artifacts/flows/${name}-${project < 800 ? 'phone' : 'desktop'}.png`, fullPage: true })
}

/** Fails the test if the page talks to anything but its own origin. */
export function guardNetwork(page: Page) {
  const external: string[] = []
  page.on('request', (r) => {
    const u = new URL(r.url())
    const own = ['localhost', '127.0.0.1', process.env.BASE_URL && new URL(process.env.BASE_URL).hostname]
    if (!own.includes(u.hostname) && !['blob:', 'data:'].includes(u.protocol)) external.push(r.url())
  })
  return () => expect(external, 'no third-party requests').toEqual([])
}

export async function startSend(page: Page, file: string, apps: string[]) {
  page.on('console', (m) => m.type() === 'error' && console.log('[console]', m.text().slice(0, 200)))
  page.on('pageerror', (e) => console.log('[pageerror]', e.message))
  await page.goto('/')
  await page.locator('main input[type=file]').setInputFiles(FIX(file))
  await expect(page.getByRole('heading', { name: 'Got it.' })).toBeVisible()
  await page.getByRole('button', { name: 'Continue' }).click()
  for (const a of apps) await page.getByRole('button', { name: new RegExp(`^${a}`) }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
}

export async function finishLock(page: Page) {
  await page.getByRole('button', { name: 'Lock it' }).click()
  await page.getByRole('button', { name: 'Skip animation' }).click({ timeout: 30_000 }).catch(() => {})
  try {
    await expect(page.getByRole('heading', { name: 'Ready to send.' })).toBeVisible({ timeout: 40_000 })
  } catch (e) {
    await page.screenshot({ path: `e2e-artifacts/stall-${Date.now()}.png` })
    console.log('[stall]', (await page.locator('main').innerText()).slice(0, 600))
    throw e
  }
}

export async function download(page: Page, piece: number, label = /Download/) {
  const card = page.locator(`[data-piece="${piece + 1}"]`)
  const [dl] = await Promise.all([page.waitForEvent('download'), card.getByRole('button', { name: label }).first().click()])
  const p = await dl.path()
  return { path: p!, name: dl.suggestedFilename() }
}

export async function pieceText(page: Page, piece: number) {
  return (await page.locator(`[data-piece="${piece + 1}"]`).locator('pre').textContent())!.trim()
}

export async function receive(page: Page, files: { path: string; name: string }[], texts: string[]) {
  await page.getByRole('button', { name: 'Mirage, home' }).click()
  await page.getByRole('button', { name: 'Unlock it' }).first().click()
  await expect(page.getByRole('heading', { name: 'Drop what you received.' })).toBeVisible()
  if (files.length) await page.locator('input[type=file][multiple]').setInputFiles(files.map((f) => ({ name: f.name, mimeType: f.name.endsWith('.png') ? 'image/png' : 'application/octet-stream', buffer: readFileSync(f.path) })))
  for (const t of texts) {
    await page.locator('#paste').fill(t)
    await page.getByRole('button', { name: 'Add text' }).click()
  }
}

export async function expectUnlocked(page: Page, name: string, password?: string) {
  if (password) await page.getByLabel('Password').fill(password)
  await expect(page.getByRole('button', { name: 'Unlock' })).toBeEnabled({ timeout: 20_000 })
  await page.getByRole('button', { name: 'Unlock' }).click()
  await expect(page.getByRole('heading', { name })).toBeVisible({ timeout: 30_000 })
}
