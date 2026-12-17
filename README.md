# Mỹ thuật Việt Nam 40 năm Đổi mới / Vietnamese Fine Arts 40 Years of Doi Moi

Website for the exhibition **Mỹ thuật Việt Nam 40 năm Đổi mới (1986-2026)** / **Vietnamese Fine Arts 40 Years of Doi Moi (1986-2026)**. The exhibition shows 20 artists and 40 works of painting and sculpture at the Nanyang Academy of Fine Arts (NAFA), Singapore, from 21/12/2026 to 03/01/2027. It is organised by the Embassy of Vietnam in Singapore and the Ministry of Foreign Affairs of Vietnam.

The site is bilingual (Vietnamese by default, plus English) and is built as a static single-page app with Vite, React 19 and TypeScript. three.js (React Three Fiber) and GSAP are used for 3D and motion.

**Current phase:** 2, the full site: a cover that hands over to the catalog flip-book. Phase 1 was the Coming Soon page (still in the code, `VITE_SITE_MODE=coming-soon`). Phase 2 is the full landing page and Phase 3 is the post-exhibition archive. The live phase is chosen at build time with `VITE_SITE_MODE`.

## Quick start

Requires Node 22 (`.nvmrc`). The project path contains spaces, so quote it in your shell.

```sh
npm ci
npm run dev                              # http://localhost:5335
VITE_SITE_MODE=live npm run dev          # preview the full-site placeholder
npm run build && npm run preview         # production build + local preview
```

Other scripts: `lint`, `typecheck`, `format`, `format:check`.

Or use the `Makefile` shortcuts (run `make` to list them): `make dev`, `make dev MODE=live`, `make build`, `make preview`, `make check` (typecheck + lint + format check + build), `make clean`.

## Documentation

- [Architecture](docs/ARCHITECTURE.md): structure, rendering/animation model, performance budget, accessibility, deployment, roadmap, conventions, open questions
- [Decision records (ADRs)](docs/decisions/README.md): why each major choice was made, and when to revisit it
- [Contributing](docs/CONTRIBUTING.md): setup, and how to add pages, components, 3D scenes, animations, content and ADRs

## Repository notes

- `interface/` holds the designer's source files. It is read-only. Production copies live in `src/assets/` ([ADR 0008](docs/decisions/0008-asset-pipeline.md)).
- Some copy (Vietnamese organiser names, venue name, intro line) is still awaiting confirmation from the organisers. See [Open questions](docs/ARCHITECTURE.md#15-open-questions).
