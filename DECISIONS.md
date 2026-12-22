# Decisions

One line each: what and why.

## Setup
- Vite 8 + React 19 + TypeScript 7 from the current `create-vite` template — latest stable scaffold.
- Linter: oxlint (ships with the template) instead of ESLint — faster, already configured, MIT.
- three pinned to `~0.187` — `postprocessing` 6.39 peer range is `< 0.188`.
- GSAP not installed — its license is a custom "standard no-charge" license, not on the allowed list; Motion's timelines/sequences cover our set pieces.
- Rive, Lenis, drei `Text3D` not used — nothing scrolls long enough for Lenis; set pieces are hand-built, keeping bundles small.
- shadcn components hand-written on `radix-ui` primitives (same structure as shadcn) — every component is restyled to machined metal anyway; shadcn MCP was used to confirm the component list.
- Context7 MCP failed to connect this session — library APIs checked from the installed packages' type definitions instead.
- Display font: **Unbounded** (OFL) — its wide, rounded geometry reads better inside chrome gradients than Clash Display's sharp terminals; available on Fontsource.
- UI font: **Satoshi** (ITF Free Font License, self-hosting explicitly allowed) — characterful, readable, not Inter. Note: the license forbids redistributing the font file through public repositories, so keep this repo private or swap the file before publishing the source.
- Mono: **Geist Mono** (OFL) via Fontsource.
- HDRI: Poly Haven `studio_small_09` 1k (CC0) — soft studio lighting for chrome.
- Word list: EFF large wordlist (7776 words, CC-BY 3.0 US, attributed in the About popover).
- Emoji alphabet: generated once from Unicode `emoji-test.txt` (single code point, fully-qualified, no modifiers/flags) and committed — the order must never change.

## Crypto
- **XChaCha20-Poly1305** (`@noble/ciphers`, audited) over AES-GCM — 192-bit nonces remove nonce-reuse worries, constant-time in pure JS, identical behaviour in every browser and in Node tests; WebCrypto AES-GCM has no streaming API anyway.
- STREAM construction like age: payload key = HKDF-SHA256(file key, salt, "mirage/v1/payload"); nonce = 15 zero bytes ‖ 8-byte big-endian counter ‖ last-chunk flag. Truncation and reordering fail authentication.
- Header authenticated by HMAC-SHA256 under an HKDF-derived header key — a wrong key is detected before any payload is touched, so "wrong key" and "damaged" are distinct errors.
- Argon2id via `hash-wasm` (fast WASM; `@noble/hashes` argon2 is ~10× slower) at 64 MiB, t=3, p=1.
- Key packet = 32-byte key + 4-byte SHA-256 checksum (36 B = 288 bits) — 1-in-4-billion chance a typo slips through; also lets the receiver search single-symbol edits to point at the typo.
- Compression: fflate deflate level 6 only for compressible types (text, json, svg, csv, wav, bmp, unknown binaries pass a quick sample test); skipped for jpg/png/mp4/mp3/zip/pdf etc.

## Graphics
- Mercury droplet = hand-written raymarched SDF shader in raw WebGL2 (not three.js) — one full-screen pass, tiny bundle, full control over the morph targets; HDRI sampled as an equirect texture for real reflections.
- Mirage transition = SVG `feTurbulence` + `feDisplacementMap` animated over the outgoing screen — real displacement of real DOM, no screenshots needed.

## UI
- Chess key's copyable text is the move list only (≈400 chars, fits Discord/Instagram); the `.pgn` download keeps standard headers.
- Vault download names are random (`locked-3f9a1c.mirage`) so the original filename never leaks to the chat app.
- Key link removes `#k=` from the address bar and history as soon as it's read.
- The mercury switches to a static render on software/weak GPUs (detected by renderer string, then by frame times) and only shades a scissor box around itself.
- Unlocked previews never render HTML/SVG as documents; SVG and text show as plain text, PDFs via pdf.js.
- e2e runs against `vite preview` (production build, real CSP).

## Phase 3 carriers
- Cards = full shuffle of deck one (52! ≈ 2^225.6) + first 12 cards of deck two (≈ 2^66.2), Lehmer-coded. A repeated card in one deck points at the typo without brute force.
- Cube = 81 moves of canonical notation (no repeated face; opposite faces only in U→D, L→R, F→B order). 18·12^80 > 2^288, so the length is fixed. Animation uses an own sticker model in SVG, not cubing.js (its GPL/MPL dual license and size weren't worth it for an isometric view).
- Melody = 16 C-major pentatonic pitches × 4 lengths = 6 bits/note, 48 notes. WAV carries a private `mrge` RIFF chunk with the key packet for an exact read; without it (re-encoded audio) the decoder segments notes on the 40 ms gaps and finds pitch with Goertzel filters. Other formats go through the browser's own audio decoder. MIDI export too.
- I Ching = 48 hexagrams in King Wen = Unicode order; the receiver also accepts hexagram numbers. Lines are drawn as SVG, so a missing font doesn't matter for the picture.
- DNA = 144 bases, 2 bits each, shown in groups of 12; U is read as T.

## Phase 4 transforms
- Every transform stores `u32 length ‖ vault`; a wrong guess is rejected by the vault's magic, so the receiver can try each transform in turn without false positives.
- Own PNG encoder/decoder on fflate (8-bit RGB/RGBA, all five filters on read) so pixels are exact; the browser canvas would premultiply alpha and lose low bits.
- Photo: 2 LSB per R/G/B (6 bits/px). The sender's photo is decoded and scaled on the page (canvas), then sent to the worker as raw RGBA; it is upscaled if needed to fit the data, max 4096 px a side. Without a photo, a procedural desert-at-dusk picture is used. Output name looks like a camera file (`IMG_1234.png`).
- Noise art: top nibble art, low nibble data (12 bits/px), at least 720×720.
- Song: 16-bit stereo 44.1 kHz WAV, 2 LSB per sample (~22 KB/s), generated ambient A-minor pad (12 s minimum), or the sender's audio decoded by the browser and looped. Capped at 4 MB to keep WAVs reasonable.
- Chess games: 32-byte blocks with a leading 0x01 (never a zero-length game), one game each, ordered by the Round tag. Capped at 8 KB because chess.js move generation is ~0.1 s per game.
- Invisible text: one variation selector (VS1–VS256) per byte, tucked after the first letter of the cover message. Byte-per-char beats 2-bit zero-width schemes by 4×. Compatibility is marked honestly: not every app keeps them.
- Glyph text: 14 bits per character from U+4E00, all within CJK Unified Ideographs.
- Twin shares: one-time-pad XOR split; each share carries a magic, an 8-byte pair id and its index. The receiver shows "one of two halves" until the second arrives, then joins them.
- Spreadsheet: 7 bytes per CSV row (description index, amount in cents, 4-byte invoice ref). Dates/categories are decoration. Warns not to re-save in Excel.
- FASTA: 2 bits per base, 60 per line. Whole-file melody: MIDI with the Melody alphabet (6 bits/note), capped at 32 KB.
- Spectrogram: not built. Making a picture appear in the spectrogram while also reliably decoding data needs careful FSK tuning that I couldn't verify well in the time; it's listed under open issues rather than shipped half-working.

## Phase 5
- Security review done by hand (the security-review skill needs a git remote). Fixes: preview MIME allow-list, opaque downloads, PNG size guard. See SECURITY.md.
- `_headers` is generated from the same CSP list at build time, adding `frame-ancestors 'none'` (impossible from a meta tag), `no-referrer`, `nosniff`, COOP, a Permissions-Policy and long caching for hashed assets.
- Frozen v1 fixtures (`src/crypto/fixtures/`) test that old files keep opening. Never regenerate them: add new ones for new versions.
- Licenses: besides the listed ones, three permissive licenses appear: `graceful-fs` (BlueOak-1.0.0, build-time only via Tailwind), `postprocessing` (Zlib, installed but not imported), `random-uint-below` (Unlicense, via cubing). None is copyleft. three/r3f/postprocessing/cubing are installed from Phase 0 but not shipped; they could be removed.
- Method hero shows a real encoding of a throwaway random key ("example, not your key") so people see what they'll send.
- Not deployed: wrangler isn't logged in, and a `--temporary` public preview would publish without the owner's say-so. `npm run deploy` is ready.

## Phones and facts (2026-12-22)
- Goal: every screen fits a phone without scrolling (checked at 393×659 and 360×640 by `e2e/fit.spec.ts`, for every key form and disguise). Done by compacting below `sm`/`lg` only; desktop is unchanged. On phones: method previews and taglines hide, long previews clip to a few lines (scrollable, and the full text is still what Copy copies), the per-app "how to send" steps move into a sheet behind a "How" button, Share is icon-only, the photo disguise shows as a thumbnail, cards deal into a 13-column grid, and the droplet steps aside while a key animation plays.
- Crypto facts: 44 checked facts in `src/data/cryptoFacts.ts`, shuffled so each shows once per round with no repeat at round boundaries; one every 10 s, pausing on hover, focus, a hidden tab or the Pause button. Static text, nothing fetched.
- Fixed two real bugs found on the way. `useSequence` wrote `onStep?.(shown++)`, which skips the increment when there's no callback: the chess key animation (no sound callback) looped forever and froze the tab in every browser. And `MirageStage` cancelled its own haze-out frame on re-render, so the old screen never left the page.

## Unlock screen as a checklist (2026-12-23)
- The receiver shows two slots, locked file and key (or password), each ticked when it arrives. Only the input for the missing piece is shown: once the file is in, the file drop zone goes away and the key box takes its place; once both are in, inputs go and Unlock is the one action. The heading says what's needed next ("Now add the key.", "Ready to unlock.").
- Files can be dropped anywhere on the page. Entering a key by hand (e.g. the 23 word boxes) is behind "Type it in by hand", so the default is one paste box.
- "Not recognised" and typo messages are dismissable alerts that clear themselves once something valid is added.
- Fixed: the password box vanished after the first character, so a wrong password couldn't be retyped. Fixed: the static droplet's shadow left a speck when its anchor was hidden.

## One way to send: disguise + your own password (2026-12-23)
- The owner asked for fewer options: the file itself must become ordinary media that doesn't look locked. The "Send securely / Transform it" choice is gone: every send is a disguise. Steps: file → app → disguise → look (cover + file name) → lock.
- Lock defaults to **a password the sender types**, for the "inside joke" use case: the friend only needs the file. Minimum 8 characters; Argon2id slows guessing, and the UI says plainly that a longer phrase is much harder to guess. Fun keys and key links are still offered as alternatives.
- File names: a plain default that fits the media ("Desert at dusk.png", or the cover's own name), with styles such as Screenshot / camera / chat photo / voice memo; the sender can type anything. The extension is fixed by the format. No random hex anywhere.
- Twin shares aren't offered any more (two random `.bin` halves look locked) but still open on receive. Small files now default to a photo rather than chess games.
- Files too big for any disguise (~12 MB for photos) fall back to a `.mirage` file + key, offered on the disguise step with the reason. Receiving keeps supporting every older format.
