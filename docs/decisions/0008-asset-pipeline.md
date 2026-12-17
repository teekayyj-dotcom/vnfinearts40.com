# 0008. Asset pipeline: designer sources vs production assets

- **Status:** Accepted
- **Date:** 2026-12-14

## Context

The designer delivers exports into `interface/`, with names from their tooling and Vietnamese diacritics in file names:

| Source (`interface/`)           | What it is                                                                                                                                                                                     | Size             |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| `Asset 1.png`                   | Organisers' header: state emblem with "The Embassy of the Socialist Republic of Viet Nam in the Republic of Singapore" and "Ministry of Foreign Affairs of the Socialist Republic of Viet Nam" | 524×70, 12 KB    |
| `Asset 3.1.png`                 | Key visual, layer 1: flat bronze (`#A58370`) "40" with a circular artwork collage; the centre of the ring is transparent. Replaced `Asset 2.png` (same composition with the title baked in)    | 794×525, 343 KB  |
| `Asset 3.2.png`                 | Key visual, layer 2: bilingual title and "1986-2026" in gold, laid over the ring centre (532, 262)                                                                                             | 246×122, 17 KB   |
| `Asset 3.png`                   | Vertical title strip (bilingual title + 1986-2026, rotated)                                                                                                                                    | 27×323, 8 KB     |
| `Asset 4.png`, `Asset 5.png`    | Solid `#443B36` fills (strip and square)                                                                                                                                                       | —                |
| `Links/Vùng cao.jpg`            | Artwork image, _Vùng cao_                                                                                                                                                                      | 1280×917, 452 KB |
| `Fonts/SFUBemboldMediumTTF.TTF` | SFU Bembo Medium (500). The file name typo is in the source                                                                                                                                    | 88 KB            |
| `Fonts/SFUBemboBold.TTF`        | SFU Bembo Bold (700)                                                                                                                                                                           | 92 KB            |

Problems with using these files directly:

- The names contain spaces, uppercase letters and diacritics. On macOS these are often stored in NFD, which causes URL-encoding and case-sensitivity bugs on Linux CI and CDNs.
- None of the files are optimised for the web.
- The designer will re-export, so anything the code points at directly can be overwritten.

## Decision

- **`interface/` is read-only source material.** Code never imports from it. It stays in the repo as the reference for what the designer delivered.
- **Production copies live in `src/assets/`.** Names are kebab-case ASCII with diacritics stripped, and files are grouped by purpose:

  | Production path                                    | From                            |
  | -------------------------------------------------- | ------------------------------- |
  | `src/assets/brand/organisers-header.png`           | `Asset 1.png`                   |
  | `src/assets/brand/key-visual-40.png` / `.webp`     | `Asset 3.1.png`                 |
  | `src/assets/brand/key-visual-title.png` / `.webp`  | `Asset 3.2.png`                 |
  | `src/assets/brand/vertical-title.png`              | `Asset 3.png`                   |
  | `src/assets/artworks/vung-cao.jpg`                 | `Links/Vùng cao.jpg`            |
  | `src/assets/fonts/sfu-bembo-medium.woff2` / `.ttf` | `Fonts/SFUBemboldMediumTTF.TTF` |
  | `src/assets/fonts/sfu-bembo-bold.woff2` / `.ttf`   | `Fonts/SFUBemboBold.TTF`        |

  `Asset 4/5` are not copied. They are flat colour (sampled as `#443B36`), so CSS uses `var(--color-ink)` instead.

- **Images and fonts are imported through Vite** (`import keyVisual from '@/assets/brand/key-visual-40.png'`, `url()` in CSS). The build content-hashes them, so they can be cached as `immutable`.
- **`public/` is only for files that need a stable, unhashed URL.** Currently that is `favicon.svg` and `og-image.png`. The OG image is currently a 794×525 copy of the key visual (377 KB). It should be replaced by a purpose-made 1200×630 image and referenced by absolute URL once the domain is known. Later: `apple-touch-icon.png`, `robots.txt`, and the KTX2/Basis and Draco decoder files.
- **Fonts.** Both weights were converted from the designer TTFs to WOFF2 with fontTools (about 28 KB each, down from about 90 KB). The TTF is kept as the fallback `src`. `fonts.css` declares one family `'SFU Bembo'` with weights 500 and 700 and `font-display: swap`. The fallback stack (`--font-serif` in tokens) is `'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, serif`, chosen for similar proportions. The fonts are not subset. If swap-related layout shift is visible, tune it with `size-adjust`/`ascent-override` on a fallback `@font-face`. If subsetting, keep Basic Latin, Latin-1, Latin Extended-A/B and **Latin Extended Additional (U+1EA0-1EF9)**, which holds the Vietnamese precomposed letters.
- **Preloading the LCP font.** Hashed font URLs can't be hard-coded in `index.html`. If the Medium weight must be preloaded and swap causes visible layout shift, move that one file to `public/fonts/` with a stable name, or inject the preload with a small Vite plugin. Record whichever is chosen.
- **Optimisation.** Export web derivatives at the needed sizes (1× and 2× for retina), serve AVIF/WebP with a JPEG/PNG fallback through `<picture>`/`srcset`, and always set `width`/`height`. A build plugin (e.g. `vite-imagetools`) may generate variants from one source import. Add it once there is more than a handful of images.

## Consequences

- Asset URLs are stable within a build and safe on case-sensitive file systems and CDNs. Cache invalidation is automatic.
- Re-exports from the designer don't break the build. Someone deliberately updates the production copy, which also gives a point to review size and quality.
- Assets exist twice (source + production). That is intentional. Don't "fix" it by importing from `interface/`.
- **Known gaps to raise with the designer or organisers:**
  - `organisers-header.png` (524×70) and `vertical-title.png` (27×323) are too small to look sharp on retina screens. Request SVG or 2× and 3× exports.
  - `key-visual-40.png` is the likely LCP element at 794 px wide. Request a ≥ 1600 px source and serve a compressed WebP/AVIF under 200 KB.
  - Text baked into images (organisers, title, vertical strip) can't be translated or read by screen readers. Every such image needs full alt text. Where layout allows, prefer live text in SFU Bembo, e.g. `writing-mode: vertical-rl` for the vertical title, and keep the PNG only if the typography can't be reproduced.
  - _Vùng cao_ needs credits (artist, year, medium, dimensions) in both languages, and permission to reproduce online. Do the same for every artwork image added later.
  - **Font licence:** confirm that the SFU Bembo licence allows web embedding (self-hosted WOFF2) before launch.
- Phase 2+ 3D textures follow the rules in ADR 0003: KTX2/WebP, sized to use, and decoders in `public/`.

## Alternatives considered

- **Import directly from `interface/`.** No duplication, but it inherits bad file names, breaks when the designer re-exports, and mixes source files with deliverables.
- **Everything in `public/`.** Simple, but there's no hashing: long-term caching or reliable cache busting can't both be had, missing files aren't caught at build time, and no import graph is available for optimisation.
- **External image CDN / DAM (Cloudinary, imgix).** On-the-fly resizing is useful for a large gallery, but it adds a vendor and cost. Reconsider in Phase 2 if artwork variants become hard to manage at build time, or with a CMS (ADR 0006).
