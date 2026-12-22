# Mirage

Lock any file in your browser and send it to a friend in disguise: a chess game, a deck of cards, a photo, a song. Your friend opens it on the same site. Nothing is uploaded.

- **Send securely (Mode A):** you get a locked `.mirage` file plus its key in a fun form: chess game, 23 words, emoji, QR code, deck of cards, melody, Rubik's cube scramble, I Ching hexagrams, DNA. Or use a password or a key link.
- **Transform it (Mode B):** the whole locked file becomes something else: hidden in a photo, noise art, hidden in a song, chess games, invisible text, glyph text, twin shares, an expenses spreadsheet, a DNA sequence file, a MIDI tune.

How it's built: `FORMAT.md` (bytes), `SECURITY.md` (threat model), `DECISIONS.md` (choices and why), `PROGRESS.md` (status).

## Run it locally

Needs Node 20+.

```bash
npm install
```

```bash
npm run dev
```

Then open http://localhost:5173. Other commands:

```bash
npm test
```

```bash
npx playwright install chromium webkit
```

```bash
npm run test:e2e
```

```bash
npm run build && npx vite preview
```

`npm test` runs the unit tests (Vitest: crypto round-trips, every carrier and transform, chess perft, frozen v1 fixtures). `npm run test:e2e` runs the Playwright sender→receiver flows on desktop Chromium and iPhone WebKit against the production build. The preview command serves the production build with its strict CSP.

## Deploy (Cloudflare Workers, static assets)

The site is fully static: `npm run build` writes `dist/`, including `dist/_headers` with the security headers. `wrangler.jsonc` tells Cloudflare to serve `dist/` with no server code.

**Auto-deploy (how it's set up):** the GitHub repo is connected in the Cloudflare dashboard (Workers & Pages → Create → Import a repository). Build command `npm run build`, deploy command `npx wrangler deploy`. Every push to `main` redeploys; other branches get preview URLs.

**By hand:** log in once with `npx wrangler login`, then run `npm run deploy`.

Any static host works. If yours doesn't read `_headers`, copy those headers into its own config.

**Fonts:** Satoshi (`public/fonts/Satoshi-Variable.woff2`) is under the ITF Free Font License. Self-hosting it on your site is fine. Don't publish it in a public source repository: keep the repo private, or swap the font out before making it public.

## Licenses

Dependencies are MIT, BSD, Apache-2.0, ISC or MPL-2.0 (check with `npm run licenses`). Fonts: Unbounded and Geist Mono (OFL), Satoshi (ITF FFL). The HDRI is CC0 (Poly Haven). The wordlist is the EFF large wordlist (CC BY 3.0 US, © Electronic Frontier Foundation).
