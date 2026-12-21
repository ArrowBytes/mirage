# Mirage security notes

## What Mirage protects

- **Contents of the file.** The file is encrypted in your browser with XChaCha20-Poly1305, using a fresh random 256-bit key for every file. Without that key (or the password), nobody can read it. That includes the chat app, the email provider, and whoever hosts this site.
- **Name, type, size and note.** These sit inside the encryption. The `.mirage` file shows only a format version, which kind of key was used (e.g. "chess game"), the chunk size, salts and the password settings. Download names are random (`locked-3f9a1c.mirage`).
- **Tampering.** Every 64 KiB chunk is authenticated, and the header has its own MAC. Any change, reordering or truncation is caught and reported as "damaged". Nothing is ever shown half-decrypted.
- **Key typos.** Each key carries a 4-byte checksum, so a mistyped key is caught (and usually located) before decryption is tried.

## What the disguise does and doesn't do

The disguise (a chess game, a photo, a song…) **hides that a file exists from a casual look**. It does **not** add secrecy: the encryption does that. Someone who suspects Mirage was used could run the same decoder and find a `.mirage` file inside. They still couldn't open it without the key.

Hiding data in images and audio (low-bit steganography) can be spotted by statistical tools. Mirage doesn't claim otherwise.

## Threat model

**In scope:** a chat or email service, or anyone who sees one channel, reading or changing what you send. Accidental damage in transit. Guessing a weak key.

**Out of scope:**

- A compromised device (malware, a malicious browser extension, someone at your keyboard) on either end.
- A malicious copy of this website. Mirage is code your browser downloads, so you trust whoever serves it. Self-host it, or check the build if that matters to you.
- Someone who gets **both** pieces. If the key and the locked file travel in the same chat, whoever reads that chat can open the file. The app recommends two different apps for this reason.
- Weak passwords. Password mode uses Argon2id (64 MiB, 3 passes), which slows guessing down but can't save a short or common password. The strength meter and the generated five-word passphrase are there to help.
- Metadata outside the file: who sent what to whom, when, and roughly how big it was.

## Design choices

- Only audited libraries for cryptography: `@noble/ciphers` (XChaCha20-Poly1305), `@noble/hashes` (HKDF, HMAC, SHA-256), `hash-wasm` (Argon2id). Mirage composes them and never implements a primitive itself.
- Randomness comes only from `crypto.getRandomValues`.
- Everything runs locally: no backend, no accounts, no uploads, no analytics. The production build sets a strict Content Security Policy (`default-src 'self'`, no third-party origins, `connect-src` limited to the site itself) and the deployed site adds `frame-ancestors 'none'`, `no-referrer`, `nosniff` and COOP headers (`dist/_headers`).
- Key links put the key after `#`, which browsers never send to the server. Mirage removes it from the address bar and history as soon as it's read.
- Unlocked files are previewed without ever being run: images, audio and video only with allow-listed media types, PDFs drawn to a canvas by pdf.js, and text and SVG shown as plain text. HTML is never rendered. Downloads are always saved as opaque bytes.
- Header parsing limits the password settings (8 MiB–1 GiB memory, ≤16 passes), so a crafted file can't freeze the browser with an absurd password-check cost. Image decoding refuses absurd dimensions before decompressing.
- Crypto and decoding run in a Web Worker.

## Review log

- Dec 2026, self-review before release (the automated security-review skill needs a git remote; there isn't one, so this was done by hand). Fixed: preview blob URLs used the sender-supplied MIME type, so a crafted file could get an HTML blob URL in the site's origin (now allow-listed); downloads now use `application/octet-stream`; added a PNG size guard. No other issues found in key handling, randomness, nonce construction, header MAC ordering, error reporting or storage (only the mute setting is stored).

## Reporting

Found a problem? Please open a private report with the maintainer before publishing details.
