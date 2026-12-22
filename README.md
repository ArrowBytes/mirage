# Mirage

Turn any file into an ordinary-looking photo, song or document, locked with a password only you and your friend know. Your friend drops it into the same site and types the password to get the original back. Everything happens in the browser; nothing is uploaded.

**Want to try it? Go to [mirage.heathaze.workers.dev](https://mirage.heathaze.workers.dev).** Lock a photo with a password, send it to yourself, and open it again. Nothing leaves your device.

**Example:** two friends at a restaurant share an inside joke. One locks a file into a photo with the joke as the password and sends it. To anyone else it's just a photo; the friend opens it on Mirage with the joke.

## How sending works

1. **Drop a file.**
2. **Pick the app you'll send it on** (WhatsApp, email, Drive…), so Mirage chooses a disguise that app won't damage.
3. **Pick a disguise.** The file itself becomes the media: hidden in a photo, noise art, hidden in a song, chess games (PGN), invisible text, glyph text, an expenses spreadsheet (CSV), a DNA sequence file (FASTA) or a MIDI tune.
4. **Make it look real.** Use your own cover photo or song, and name the file. It starts with a plain name (or your cover's name), and there are styles such as *Screenshot 2026-12-23 at 14.32.10*, *IMG_4821* or *New Recording 12*. Never random characters.
5. **Choose the lock:**
   - **Password** (default): one you type yourself, at least 8 characters. Your friend only needs the file.
   - **Fun key:** a random key sent separately as a chess game, 23 words, emoji, a QR code, a deck of cards, a melody, a Rubik's cube scramble, I Ching hexagrams or DNA.
   - **Link:** a link that opens Mirage with the key filled in.

The disguise hides that a file exists; the encryption is what protects it (XChaCha20-Poly1305, with Argon2id for passwords). A longer phrase is much harder to guess than a short word. Files too big to disguise (over about 12 MB) can still be locked as a plain `.mirage` file with a key. Files in the older formats still open.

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
