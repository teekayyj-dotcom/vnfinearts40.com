# Contributing

Read [`ARCHITECTURE.md`](./ARCHITECTURE.md) first. The rules below are the practical version of it.

## Setup

```sh
nvm use                      # Node 22, from .nvmrc
npm ci                       # install exactly what package-lock.json pins
cp .env.example .env.local   # optional: set VITE_SITE_MODE locally (git-ignored)
npm run dev
```

Quote the project path in your shell. It contains spaces.

## Scripts

| Script                 | What it does                                                          |
| ---------------------- | --------------------------------------------------------------------- |
| `npm run dev`          | Vite dev server with HMR                                              |
| `npm run build`        | Type-check (`tsc -b`), then production build to `dist/`               |
| `npm run preview`      | Serve `dist/` locally. Use this for Lighthouse and performance checks |
| `npm run typecheck`    | `tsc -b` only                                                         |
| `npm run lint`         | ESLint (flat config)                                                  |
| `npm run format`       | Prettier, writing changes, **including Markdown in `docs/`**          |
| `npm run format:check` | Prettier, check only (for CI)                                         |

Before opening a PR, run `npm run format && npm run lint && npm run build`, or `make format check`.

The root `Makefile` is a thin alias layer over these npm scripts (`make` lists the targets; `MODE=live` sets `VITE_SITE_MODE`). The npm scripts remain the source of truth: add new commands to `package.json` first, then alias them in the `Makefile` if useful.

To preview another site mode: `VITE_SITE_MODE=live npm run dev` (or `npm run build`). Valid values are `coming-soon` (the default) and `live`. See [ADR 0007](./decisions/0007-site-mode-feature-flag.md).

## Adding a component

1. Create `src/components/<Name>/<Name>.tsx` (named export), `<Name>.module.css`, and `index.ts` (re-export).
2. Style it with tokens only: use semantic ones (`var(--color-text)`, `var(--color-accent)`, `var(--space-4)`, `var(--text-lg)`). Don't put raw hex or px font sizes in the module. Use camelCase class names.
3. Take text from `content/` via props or `useLocale()`. Don't hard-code strings in either language.
4. A `.tsx` file exports only components. Put contexts, constants and helpers in a `.ts` file (react-refresh rule).
5. Check keyboard access, the visible focus ring, a 24×24 px minimum target size, and contrast. Gold text on `--color-ink` is only allowed at large sizes (ARCHITECTURE §7).

## Adding a page

1. Create `src/pages/<Name>/index.tsx` with a **default export**, because pages are `React.lazy` targets. As the page grows, split it into `<Name>.tsx` + `<Name>.module.css` and keep `index.tsx` as a re-export.
2. Phase 1 has no router. A page is reached through a site mode: add it to `SITE_MODES` in `src/config/site.ts` and `src/vite-env.d.ts`, then map it in `src/app/App.tsx` with `lazy(() => import('@/pages/<Name>'))`. From Phase 2, pages are routes. The router choice will be recorded in a new ADR.
3. Give the page one `<h1>` and landmarks, and make sure it works with JS animations and 3D disabled.

## Adding a 3D scene

1. Create `src/three/scenes/<Name>.tsx` with a **default export**. Only files under `src/three/` may value-import `three` or `@react-three/*`.
2. Load it from a page with `lazy(() => import('@/three/scenes/<Name>'))` inside `<Suspense>`. Use the scene's own path, not the `@/three` barrel.
3. Use one `<Canvas dpr={[1, 2]}>` per page. Pause it when off-screen or when the tab is hidden. Use `frameloop="demand"` if the scene is static between interactions.
4. Render a static image first and mount the canvas only if WebGL 2 is available and `usePrefersReducedMotion()` is false. A gallery also needs a non-3D list/grid equivalent.
5. Read colours from hex brand tokens (`--color-gold` etc.) rather than duplicating them. Compress textures (KTX2/WebP, ≤ 2048 px). Self-host decoders in `public/`.
6. After `npm run build`, confirm `three` is not in the entry chunk.

Details: [ADR 0003](./decisions/0003-threejs-via-react-three-fiber.md).

## Adding an animation

1. Import from the project module: `import { gsap, useGSAP } from '@/animations/gsap'`. Never import from `'gsap'` or `'@gsap/react'` directly.
2. Animate inside `useGSAP(() => { … }, { scope: containerRef })`. Wrap event-handler tweens in `contextSafe`.
3. Wrap motion in `gsap.matchMedia()` with `'(prefers-reduced-motion: no-preference)'`. Under reduce, show the end state.
4. Need a plugin (e.g. ScrollTrigger)? Register it in `src/animations/gsap.ts`, nowhere else.
5. In 3D, `useFrame` owns per-frame values. A GSAP tween may drive a three.js property only if nothing in `useFrame` writes it at the same time. Prefer tweening a proxy object.

Details: [ADR 0004](./decisions/0004-gsap-for-animation.md).

## Adding content (both locales)

1. Add the field to the content type (e.g. `ExhibitionContent` in `src/content/exhibition.ts`) as `Localized` (or `Localized<T>`).
2. Fill in **both** `vi` and `en`. `npm run typecheck` fails if either is missing.
3. Render it as `exhibition.<field>[locale]`, with `locale` from `useLocale()` (imported from `@/i18n`).
4. Paste Vietnamese text as NFC. If it came from a file name or PDF, normalise it with `text.normalize('NFC')`. Check the diacritics render in SFU Bembo.
5. Mark copy that wasn't supplied by the organisers (your own translation or wording) in the PR description, and add it to ARCHITECTURE §15 Open questions until it is confirmed.
6. If you change dates, update both the display strings (`dates`) and the ISO fields (`openingDate`, `closingDate`).

## Adding an asset

Copy the file from `interface/` (never import it from there) into `src/assets/<brand|artworks|fonts>/` with a kebab-case ASCII name, optimised for the web. Import it through Vite. Use `public/` only when a stable URL is required. See [ADR 0008](./decisions/0008-asset-pipeline.md).

## Adding an ADR

1. Copy the template from [`decisions/README.md`](./decisions/README.md) to `docs/decisions/NNNN-short-title.md`, using the next free number.
2. Set `Status: Proposed`. Fill in Context, Decision, Consequences (with revisit triggers) and Alternatives considered.
3. On merge, set `Accepted` and add it to the index. If it replaces an earlier ADR, mark that one `Superseded by NNNN`.
4. Update `ARCHITECTURE.md` if the summary changes.

## Commits

Use [Conventional Commits](https://www.conventionalcommits.org/), e.g. `feat(coming-soon): add locale switch`, `content: confirm VI organiser names`, `docs(adr): add 0009 router choice`. The full list of types and scopes is in ARCHITECTURE §14.
