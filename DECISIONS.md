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
