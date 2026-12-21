# Mirage file format

Everything here is little-endian unless marked otherwise. The reference code is `src/crypto/format.ts` and `src/crypto/vault.ts`. Frozen v1 files live in `src/crypto/fixtures/` and are tested on every run: they must keep opening.

## 1. The vault (`.mirage`), version 1

```
off  len  field
  0    6  magic "MIRAGE"
  6    1  version = 1
  7    1  flags: bit 0 = password-protected
  8    1  key carrier id (table below); 0 = key link, 255 = password
  9    1  log2(chunk size), 16 = 64 KiB (accepted range 10–24)
 10   16  salt (HKDF salt)
-- password only --
 26    4  Argon2id memory in KiB (u32), accepted 8 MiB … 1 GiB
 30    1  Argon2id iterations (1–16)
 31    1  Argon2id parallelism (1–8)
 32   16  Argon2id salt
 48   24  wrap nonce
 72   48  wrapped file key = XChaCha20-Poly1305(KEK, wrap nonce, file key)  (32 + 16 tag)
-- always --
  …   32  HMAC-SHA256(header key, every header byte above)
  …       payload chunks
```

The header is 58 bytes (key mode) or 152 bytes (password mode).

### Keys

- **File key:** 32 random bytes from `crypto.getRandomValues`, new for every file.
- **Password mode:** KEK = Argon2id(NFKC(trim(password)), Argon2 salt, params) → 32 bytes. It only wraps the file key.
- **Header key** = HKDF-SHA256(ikm = file key, salt, info = `"mirage/v1/header"`, 32).
- **Payload key** = HKDF-SHA256(ikm = file key, salt, info = `"mirage/v1/payload"`, 32).

The header MAC is checked before any payload is touched. In key mode a bad MAC means the wrong key. In password mode the key unwrap fails first on a wrong password, so a bad MAC means a damaged file.

### Payload: STREAM over XChaCha20-Poly1305

The plaintext stream is:

```
u32 metaLen ‖ meta JSON ‖ content (deflated when meta.z = 1)
meta JSON = {"v":1, "name", "type", "size", "note"?, "z"?}
```

It is cut into chunks of exactly `C = 2^chunkLog` bytes. The last chunk holds 0…C bytes. Each chunk is sealed with the payload key and this nonce:

```
nonce (24 bytes) = 15 zero bytes ‖ chunk counter (u64, big-endian) ‖ last-chunk flag (0x00 / 0x01)
```

so each sealed chunk is its plaintext plus a 16-byte tag. Reordering, dropping, duplicating or truncating chunks breaks authentication. Truncation is caught because the final chunk must carry flag 1. After decryption, the content length must equal `meta.size`.

The filename, MIME type, size and note exist **only inside** the ciphertext.

## 2. Key packet (what key carriers encode)

```
36 bytes = file key (32) ‖ first 4 bytes of SHA-256(file key)
```

Carriers turn the 36 bytes (288 bits) into symbols with exact mixed-radix arithmetic (`src/lib/bigint.ts`). The checksum catches typos, and a single-symbol search uses it to point at where the typo is.

| id | carrier | encoding |
|---:|---|---|
| 0 | Key link | `https://<site>/#k=<base64url(packet)>` (the fragment is never sent to a server) |
| 1 | Word phrase | 23 words from the EFF large wordlist (radix 7776) |
| 2 | Emoji line | 29 emoji from a fixed 1024-emoji alphabet (`src/data/emoji1024.ts`, order frozen) |
| 3 | QR code | QR of the key link |
| 4 | Chess game | Legal game: at each ply, the moves are sorted by UCI (game-ending moves removed) and one is picked by `n mod count` |
| 5 | Deck of cards | Lehmer code: full permutation of deck one (52!) + first 12 cards of deck two |
| 6 | Rubik's cube | 81 canonical moves (no repeated face; opposite faces only in U→D, L→R, F→B order) |
| 7 | Melody | 48 notes × (16 pentatonic pitches × 4 lengths); WAV also stores the packet in a `mrge` RIFF chunk |
| 8 | I Ching | 48 hexagrams, value v = hexagram v+1 = U+4DC0+v |
| 9 | DNA | 144 bases, A=0 C=1 G=2 T=3 |
| 255 | (password) | no carrier |

Numbers are never reused.

## 3. Disguises (Mode B transforms)

Every transform stores `frame = u32 length ‖ vault` and then pads with random data. The vault's own magic and MAC tell a real disguise apart from an ordinary file.

| id | transform | container |
|---:|---|---|
| 20 | Hidden in a photo | 8-bit RGB PNG; 2 LSBs of R, G, B in pixel order carry the frame bits (MSB first) |
| 21 | Noise art | 8-bit RGB PNG; low 4 bits of R, G, B carry the frame |
| 22 | Hidden in a song | 16-bit PCM WAV; 2 LSBs of each interleaved sample |
| 23 | Chess games | PGN; game *i* (tag `Round "i"`) encodes block *i* = 0x01 ‖ 32 bytes of the frame |
| 24 | Invisible text | each frame byte b → U+FE00+b (b < 16) or U+E0100+(b−16), after the first letter of a cover message |
| 25 | Glyph text | frame as 14-bit symbols, each → U+4E00 + symbol |
| 26 | Twin shares | each share = `"MRGTWIN1"` ‖ pair id (8) ‖ index (1) ‖ body; share 1 body = random pad, share 2 body = frame XOR pad |
| 27 | Expenses spreadsheet | CSV, header `Date,Description,Category,Amount,Reference`; per row 7 bytes: description index (vendor ≪ 4 ‖ item), amount in cents (u16 BE), `INV-` + 4 bytes hex |
| 28 | DNA sequence file | FASTA; frame as 2-bit bases A C G T, 60 per line |
| 29 | Whole-file melody | MIDI; frame as 6-bit notes in the Melody alphabet |
