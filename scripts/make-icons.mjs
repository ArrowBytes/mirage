// Renders the app icons (PNG) from the logo with headless Chromium. Run: node scripts/make-icons.mjs
import { chromium } from '@playwright/test'
const svg = (s) => `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 32 32">
<defs><linearGradient id="g" x1="0" y1="0" x2="0.3" y2="1"><stop offset="0" stop-color="#fbfcfe"/><stop offset=".38" stop-color="#9a9ea8"/><stop offset=".52" stop-color="#3a3c44"/><stop offset=".6" stop-color="#e6e8ee"/><stop offset="1" stop-color="#70747e"/></linearGradient>
<radialGradient id="bg" cx=".3" cy=".2" r="1"><stop offset="0" stop-color="#26262c"/><stop offset="1" stop-color="#0d0d10"/></radialGradient></defs>
<rect width="32" height="32" fill="url(#bg)"/>
<g transform="translate(16 16.6) scale(.62) translate(-16 -16)"><path d="M16 2.5c5.6 6.3 9.5 11.6 9.5 16.4a9.5 9.5 0 0 1-19 0C6.5 14.1 10.4 8.8 16 2.5z" fill="url(#g)"/><path d="M6.9 19.6h18.2" stroke="#0d0d10" stroke-width="1.6"/></g></svg>`
const b = await chromium.launch()
const p = await b.newPage()
for (const [s, name] of [[192, 'icon-192.png'], [512, 'icon-512.png'], [180, 'apple-touch-icon.png']]) {
  await p.setViewportSize({ width: s, height: s })
  await p.setContent(`<html><body style="margin:0">${svg(s)}</body></html>`)
  await p.screenshot({ path: `public/${name}`, omitBackground: false })
}
await b.close()
