# Architecture

Website for the exhibition **Mỹ thuật Việt Nam 40 năm Đổi mới (1986-2026)** / **Vietnamese Fine Arts 40 Years of Doi Moi (1986-2026)**.

|            |                                                                                                                                                                                                                                                                       |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dates      | 21/12/2026 - 03/01/2027                                                                                                                                                                                                                                               |
| Venue      | Nanyang Academy of Fine Arts (NAFA), Singapore                                                                                                                                                                                                                        |
| Scope      | 20 artists, 40 works (painting and sculpture)                                                                                                                                                                                                                         |
| Organisers | Embassy of Vietnam in Singapore; Ministry of Foreign Affairs of Vietnam (official forms on the header artwork: "The Embassy of the Socialist Republic of Viet Nam in the Republic of Singapore", "Ministry of Foreign Affairs of the Socialist Republic of Viet Nam") |
| Languages  | Vietnamese (default), English                                                                                                                                                                                                                                         |

This document describes how the site is built and why. The reasoning behind each major choice is in the ADRs under [`decisions/`](./decisions/README.md). If this document and an ADR disagree, the ADR is authoritative. Fix this document when that happens. Unresolved items are listed in [§15 Open questions](#15-open-questions).

---

## 1. Goals and non-goals

### Goals

- **Ship a Coming Soon page first, then grow it into the full site.** The full site is deployed by changing configuration, not by a rewrite ([ADR 0007](./decisions/0007-site-mode-feature-flag.md)).
- **Present the artworks well.** Layouts are art-directed, the typography is the brand serif, and an immersive 3D viewer is possible later. None of this may hurt load time.
- **Be bilingual from day one.** Every user-facing string exists in Vietnamese and English.
- **Deploy as a static site.** The build is plain files, so any static host or CDN can serve it. No server runtime, no database.
- **Last beyond the exhibition.** After 03/01/2027 the site becomes an archive. URLs and content must stay stable.
- **Meet WCAG 2.2 AA**, including on pages with heavy motion or 3D.

### Non-goals (for now)

- Server-side rendering or per-page SEO for individual artworks. See §11 for when this stops being a non-goal.
- Ticketing, accounts, e-commerce or any user-submitted data.
- A CMS. Content lives in typed TypeScript for now ([ADR 0006](./decisions/0006-bilingual-content-model.md) lists the triggers for moving off it).
- Languages other than `vi` and `en`.
- Supporting legacy browsers (see §10).

---

## 2. Stack

Versions are the ones installed at scaffold time (2026-12-14). `package.json` and `package-lock.json` are the source of truth.

| Concern             | Choice                                                                                        | Version                    | ADR                                                       |
| ------------------- | --------------------------------------------------------------------------------------------- | -------------------------- | --------------------------------------------------------- |
| Runtime (dev/build) | Node.js (`.nvmrc`)                                                                            | 22                         | [0002](./decisions/0002-vite-react-typescript.md)         |
| Build / dev server  | Vite + `@vitejs/plugin-react`                                                                 | 8.4 / 6.3                  | [0002](./decisions/0002-vite-react-typescript.md)         |
| UI                  | React + React DOM                                                                             | 19.3                       | [0002](./decisions/0002-vite-react-typescript.md)         |
| Language            | TypeScript, `strict` + `noUncheckedIndexedAccess`                                             | ~6.0.3 (pinned, see below) | [0002](./decisions/0002-vite-react-typescript.md)         |
| Package manager     | npm (commit `package-lock.json`)                                                              | —                          | [0002](./decisions/0002-vite-react-typescript.md)         |
| 3D                  | `three` / `@react-three/fiber` / `@react-three/drei`                                          | 0.187 / 9.8 / 10.7         | [0003](./decisions/0003-threejs-via-react-three-fiber.md) |
| Animation           | `gsap` / `@gsap/react` (`useGSAP`)                                                            | 3.15 / 2.1                 | [0004](./decisions/0004-gsap-for-animation.md)            |
| Styling             | CSS custom properties (design tokens) + CSS Modules                                           | —                          | [0005](./decisions/0005-css-modules-and-design-tokens.md) |
| Content / i18n      | Typed bilingual objects + `LocaleProvider` context, no i18n library                           | —                          | [0006](./decisions/0006-bilingual-content-model.md)       |
| Site phase          | Build-time `VITE_SITE_MODE` flag                                                              | —                          | [0007](./decisions/0007-site-mode-feature-flag.md)        |
| Assets              | Imported through Vite (hashed). `public/` only for stable URLs                                | —                          | [0008](./decisions/0008-asset-pipeline.md)                |
| Lint                | ESLint flat config + typescript-eslint + react-hooks + react-refresh + eslint-config-prettier | 10 / 8.75                  | [0002](./decisions/0002-vite-react-typescript.md)         |
| Format              | Prettier                                                                                      | 3.10                       | [0002](./decisions/0002-vite-react-typescript.md)         |
| Rendering           | Client-side SPA, static build, no SSR                                                         | —                          | [0002](./decisions/0002-vite-react-typescript.md)         |

**Known constraint: TypeScript is pinned to `~6.0.3`.** typescript-eslint 8.75 supports TypeScript `>=4.8.4 <6.1.0`. Newer TypeScript (6.1+, and the native TS 7 compiler) is not supported yet. Revisit when typescript-eslint adds support: bump both together and run `npm run typecheck && npm run lint`.

**ESLint, not oxlint.** The current Vite React template ships oxlint. At scaffold time it was replaced with ESLint 10 (flat config) so the project uses the standard typescript-eslint, `react-hooks`, `react-refresh` and `eslint-config-prettier` setup, which most React developers already know. oxlint can be reconsidered as a faster pre-pass if linting becomes slow.

Not decided yet. Each needs an ADR when it is decided: a router (needed in Phase 2), a test stack (Vitest + Playwright is the expected default), analytics, and a hosting provider.

---

## 3. Folder structure

```
/
├─ interface/              Designer source files. READ-ONLY. Never imported; ignored by ESLint and Prettier.
├─ docs/                   This documentation and the ADRs.
├─ public/                 Files that need stable, unhashed URLs: favicon.svg, og-image.png.
│                          Later: robots.txt, apple-touch-icon, KTX2/Draco decoders.
├─ index.html              Vite entry HTML: <html lang="vi">, static <title>/<meta>, OG tags.
├─ .env.example            Documents VITE_SITE_MODE. Copy to .env.local (git-ignored) for local overrides.
├─ .nvmrc                  Node major version (22).
├─ eslint.config.js        ESLint flat config.
├─ .prettierrc             Prettier config (no semicolons, single quotes, width 100).
├─ tsconfig*.json          tsconfig.app.json (src, strict, @/ paths) and tsconfig.node.json (vite.config.ts).
├─ vite.config.ts          React plugin and the @/ alias (keep in sync with tsconfig.app.json "paths").
└─ src/
   ├─ main.tsx             createRoot + StrictMode, imports styles/index.css, renders <App />.
   ├─ vite-env.d.ts        Types for import.meta.env (VITE_SITE_MODE).
   ├─ app/
   │  └─ App.tsx           Wraps everything in <LocaleProvider>. Lazy-loads the page for the current site mode.
   │                       Later it also hosts the router.
   ├─ config/
   │  └─ site.ts           SITE_MODES, SiteMode, siteMode. The only file that reads import.meta.env.
   ├─ content/
   │  └─ exhibition.ts     LOCALES, Locale, DEFAULT_LOCALE, Localized<T>, and the typed exhibition object
   │                       (title, dates, venue, intro, organisers, statusLabel, opening/closing ISO dates).
   │                       Later: artists.ts, artworks.ts, ui.ts (or JSON/MDX, see ADR 0006).
   ├─ i18n/
   │  ├─ localeContext.ts  LocaleContext + LocaleContextValue type (no components, see react-refresh rule below).
   │  ├─ LocaleProvider.tsx  State, localStorage persistence ('vn40.locale'), sets <html lang>.
   │  ├─ useLocale.ts      Hook returning { locale, setLocale, toggleLocale }.
   │  └─ index.ts          Barrel. Always import from '@/i18n'.
   ├─ hooks/               Generic hooks: usePrefersReducedMotion (useSyncExternalStore on matchMedia).
   │                       Later: useInView, usePageVisibility.
   ├─ animations/
   │  └─ gsap.ts           The only place GSAP is configured. Registers plugins, sets defaults
   │                       (power3.out, 0.8 s), and re-exports { gsap, useGSAP }.
   ├─ three/               Everything that imports `three` / `@react-three/*`. Lazy-loaded only.
   │  ├─ index.ts          Barrel placeholder (see the caveat in §5).
   │  ├─ scenes/           (to add) One component per scene, each a default export for React.lazy.
   │  └─ shaders/          (to add) GLSL sources (imported with ?raw) and shader materials.
   ├─ components/          Shared UI, one folder per component with a CSS Module. index.ts barrel.
   ├─ pages/
   │  ├─ ComingSoon/       Phase 1 page (VITE_SITE_MODE=coming-soon).
   │  └─ Live/             Placeholder for the full site (VITE_SITE_MODE=live). Becomes Home/ + routes in Phase 2.
   ├─ styles/
   │  ├─ tokens.css        Design tokens: colour, type scale, spacing, radius, z-index, motion. Breakpoints in comments.
   │  ├─ fonts.css         @font-face for SFU Bembo 500/700 (woff2 + ttf fallback).
   │  ├─ global.css        Reset, base element styles, focus styles, reduced-motion defaults.
   │  └─ index.css         Imports tokens → fonts → global. main.tsx imports only this.
   └─ assets/
      ├─ brand/            organisers-header.png, key-visual-40.png, vertical-title.png
      ├─ artworks/         vung-cao.jpg, … (web-ready copies, never edited designer originals)
      └─ fonts/            sfu-bembo-medium.woff2/.ttf, sfu-bembo-bold.woff2/.ttf
```

### Dependency direction

```
app ──▶ config, i18n (provider), pages (lazy)
pages ──▶ components ──▶ styles/tokens
  │  └──▶ i18n, hooks, animations
  ├──▶ content ◀── i18n   (i18n takes the Locale type from content)
  └──▶ three (lazy import only)
```

- Only code under `three/` may `import ... from 'three'` or `@react-three/*`. Other code may only `import type` from them. A value import outside `three/` pulls three.js (~150 KB gzip) into the initial bundle.
- `components/` must not import from `pages/`. `content/` must not import React or anything from `i18n/`.
- `config/site.ts` is the only reader of `import.meta.env`.
- `interface/` is never imported. To use a designer file, process a copy into `src/assets/` ([ADR 0008](./decisions/0008-asset-pipeline.md)).
- **react-refresh rule.** `eslint-plugin-react-refresh` requires that a `.tsx` module exporting components exports only components. Contexts, constants and hooks go in separate `.ts` files, which is why `i18n/` is split. Follow the same pattern elsewhere.

---

## 4. Data and content flow

```
.env.local / host build env ──▶ config/site.ts (siteMode) ──▶ App.tsx ──lazy──▶ pages/<Page>
                                                                                  │
content/exhibition.ts (Localized<T>) ──────────────────────────────────────────────┤
                                                                                  ▼
i18n/LocaleProvider (locale state) ──useLocale()──▶ exhibition.title[locale]
        │
        ├──▶ localStorage['vn40.locale']        (persist choice; failures ignored)
        └──▶ document.documentElement.lang      (a11y, fonts, hyphenation)
```

- **Content is data, not JSX.** Pages pull typed objects from `content/` and index them by the current locale: `exhibition.title[locale]`. There is no `t()` helper or key lookup. Translatable strings never appear inside components. UI labels (e.g. `statusLabel`, and later "Close" or "Menu") also live in `content/`.
- **The type system enforces bilingual content.** `Localized<T> = Record<Locale, T>`, and `exhibition` is declared `as const satisfies ExhibitionContent`, so a missing translation fails `npm run typecheck`. With `noUncheckedIndexedAccess`, indexing a `Record<Locale, …>` with a `Locale` is still typed as defined. Indexing arrays (e.g. `organisers[0]`) yields `T | undefined` and must be handled.
- **Dates are stored twice, deliberately.** Display strings per locale (`dates.vi = '21/12/2026 - 03/01/2027'`, `dates.en = '21 December 2026 - 3 January 2027'`) control the typography exactly. ISO timestamps with the Singapore offset (`openingDate: '2026-12-21T00:00:00+08:00'`, `closingDate: '2027-01-03T23:59:59+08:00'`) are for logic, such as countdowns, "now open" or "ended" states, and JSON-LD. **If the dates change, update both.** When many dates exist (events, Phase 2 programme), derive display strings with `Intl.DateTimeFormat(locale, { timeZone: 'Asia/Singapore' })` instead.
- **The build has no runtime data fetching.** Phase 2 may load per-locale JSON lazily (ADR 0006). It still comes from the same origin and is still static.

---

## 5. Rendering and animation model

There are three systems, each owning a separate layer:

| Layer                    | Owner                                    | Examples                                                 |
| ------------------------ | ---------------------------------------- | -------------------------------------------------------- |
| DOM structure and state  | React                                    | Content, locale, layout, which page is shown             |
| DOM motion and timelines | GSAP (`useGSAP`)                         | Intro reveal, scroll-linked sections, hover choreography |
| Per-frame 3D             | R3F `useFrame`                           | Camera drift, shader uniforms (`uTime`), idle rotation   |
| Choreographed 3D moments | GSAP tweening three.js object properties | Camera move when an artwork is selected                  |

### Rules

1. **React renders, and GSAP animates what React rendered.** GSAP targets elements through a `scope` ref inside `useGSAP`. Import both from `@/animations/gsap`. GSAP never creates or removes DOM nodes, and must not animate properties that React also sets through `style` on the same element.
2. **Within one frame, a property has exactly one writer.** If a GSAP tween drives `camera.position`, no `useFrame` callback writes `camera.position` while that tween runs. A common pattern is for GSAP to tween a plain proxy object (`{ progress: 0 }`) and for `useFrame` to read it. That keeps the per-frame code as the single writer.
3. **The 3D scene state does not go through React state.** Per-frame values are mutated on refs inside `useFrame`. Calling `setState` 60 times a second re-renders the tree.
4. **Use one `<Canvas>` per page.** Multiple 3D views on a page share one canvas through drei's `<View>`. Each canvas is a separate WebGL context, and browsers limit how many can exist at once (~16).
5. **3D is progressive enhancement.** The page first renders a static image (the same one the fallback uses, which is usually the LCP element). The canvas mounts later, after idle time or when it scrolls into view, and fades in over the image. If WebGL 2 is unavailable, or `usePrefersReducedMotion()` is true, only the static image is shown.
6. **Pause rendering when it isn't visible.** Switch `frameloop` to `'never'` when the canvas is off-screen (IntersectionObserver) or the tab is hidden (`visibilitychange`). Use `frameloop="demand"` with `invalidate()` for scenes that are static between interactions.
7. **Cap DPR** with `<Canvas dpr={[1, 2]}>`. Heavy scenes may also use drei's `<PerformanceMonitor>`/`<AdaptiveDpr>` to step down quality.
8. **Reduced motion is handled in one place per system.** GSAP code wraps motion in `gsap.matchMedia()` with `(prefers-reduced-motion: no-preference)`. React code uses `usePrefersReducedMotion()`. CSS uses the `@media (prefers-reduced-motion: reduce)` defaults in `global.css`. Reduced motion means the end state is shown without movement. It does not mean hiding content.
9. **Timing comes from tokens.** GSAP defaults (`power3.out`, 0.8 s) mirror the CSS tokens `--ease-out` and `--duration-slow`. Change them together.

**Caveat: barrels and lazy loading.** `src/three/index.ts` is a barrel. Lazy-load scenes by their own path (`lazy(() => import('@/three/scenes/KeyVisualScene'))`), not through `@/three`. Once there are several scenes, going through the barrel would put all of them in one chunk. Never import `@/three` statically from non-3D code.

### Lifecycle and cleanup

- `useGSAP` creates a `gsap.context` and reverts it on unmount. That covers tweens, timelines and ScrollTriggers. Event-handler animations must be wrapped in `contextSafe`.
- R3F disposes geometries, materials and textures it created when they unmount. Manually created resources (e.g. `new THREE.Texture` outside JSX, or render targets) must be disposed in an effect cleanup.
- React 19 `StrictMode` (enabled in `main.tsx`) mounts every effect twice in development. GSAP and 3D code must survive mount → unmount → mount without duplicate tweens or leaked contexts. `useGSAP` and R3F already handle this. Hand-written effects must handle it too.
- Code must be SSR-safe: no `window`, `document` or `localStorage` access at module top level. Read them in effects, in `useSyncExternalStore` with a server snapshot (as `usePrefersReducedMotion` does), or in guarded lazy initialisers (as `LocaleProvider` does with try/catch). This keeps the prerender/SSR migration in §11 cheap.

---

## 6. Performance budget

Measured on a production build (`npm run build && npm run preview`). Lab numbers use Lighthouse mobile with Slow 4G and a mid-tier device.

| Metric                                                    | Budget                                                                                                    |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Initial JS (entry + chunks needed for first render), gzip | **< 200 KB**, excluding the lazy 3D chunk                                                                 |
| Lazy 3D chunk (three + R3F + drei + scene), gzip          | < 300 KB; loaded only after first paint                                                                   |
| Initial CSS, gzip                                         | < 30 KB                                                                                                   |
| Fonts on first view                                       | SFU Bembo woff2, about 28 KB per weight. Load only the weights used above the fold. `font-display: swap`  |
| LCP                                                       | **< 2.5 s** on 4G (p75 field data, once there is any)                                                     |
| CLS                                                       | < 0.1                                                                                                     |
| INP                                                       | < 200 ms                                                                                                  |
| Animation / 3D frame rate                                 | **60 fps** target on mid-tier mobile. Never block input                                                   |
| Hero/LCP image                                            | < 200 KB, served as AVIF/WebP with `srcset`, explicit `width`/`height`                                    |
| Gallery textures (Phase 2+)                               | KTX2 (Basis) or WebP. Longest edge ≤ 2048 px (≤ 1024 px on mobile). Power-of-two where mipmaps are needed |

Practices that keep us within budget:

- Pages are `React.lazy` chunks selected by site mode, so a visitor downloads only the current mode's page chunk.
- three.js is reachable only through a dynamic `import()`. Check `dist/` after builds (e.g. with `npx vite-bundle-visualizer`) to confirm `three` is not in the entry chunk.
- Register only the GSAP plugins that are used, in `animations/gsap.ts`. Today only `useGSAP` is registered.
- The LCP image (currently `key-visual-40.png`, 372 KB, so over budget, see ADR 0008) is imported normally, not lazy-loaded, and gets `fetchpriority="high"`.
- Fonts are not preloaded yet. Add a preload for the Medium weight if swap causes visible layout shift (ADR 0008 describes how, given hashed URLs).

---

## 7. Accessibility

The target is **WCAG 2.2 Level AA**.

- **Semantics.** The page has one `<h1>` containing the exhibition title as real text. The key visual has the title baked into its pixels, so it needs alt text or a visible or visually-hidden heading. Use landmarks (`header`, `main`, `footer`). Each image that contains text has alt text that reproduces it.
- **Language.** `<html lang>` follows the active locale (`index.html` starts with `lang="vi"`, and `LocaleProvider` updates it). Text in the other language (e.g. the English title shown under the Vietnamese one) gets its own `lang` attribute. The locale switch labels itself in each target language ("Tiếng Việt", "English"), each with `lang`.
- **Keyboard.** Everything interactive can be reached and operated with the keyboard in a logical order. Focus is always visible (`--color-focus`, which is gold). 3D interactions (Phase 2+) need keyboard equivalents, such as arrow keys or next/previous buttons.
- **Target size.** Interactive targets are at least 24×24 CSS px (WCAG 2.2 SC 2.5.8).
- **Motion.** Respect `prefers-reduced-motion` (§5, rule 8). Nothing flashes more than 3 times per second. Auto-playing motion longer than 5 s needs a pause control, or must stop when reduced motion is set.
- **3D content.** The canvas is `aria-hidden` when decorative. An immersive gallery must have an equivalent non-3D view: a list or grid of the same works with the same information, reachable without WebGL.

### Contrast (measured against the final tokens; re-measure when tokens change)

| Foreground                               | on `--color-ink-deep` `#26201B` (page bg) | on `--color-ink` `#443B36` (surface)     |
| ---------------------------------------- | ----------------------------------------- | ---------------------------------------- |
| `--color-paper` `#F4EFE8` (body text)    | 14.1:1 ✓                                  | 9.5:1 ✓                                  |
| `--color-cream` `#E0D0B0`                | 10.6:1 ✓                                  | 7.2:1 ✓                                  |
| `--color-gold` `#C59E6F` (accent, focus) | 6.5:1 ✓                                   | **4.4:1, fails AA for normal text**      |
| `--color-bronze` `#A58370`               | 4.7:1 ✓ (barely)                          | **3.2:1, large text or decoration only** |

Rules that follow from the table:

- **Gold text on the `--color-ink` surface is allowed only at large-text sizes** (≥ 24 px, or ≥ 18.66 px bold). For smaller gold text, put it on `--color-bg` (ink-deep), or use cream or paper instead.
- The focus ring needs ≥ 3:1 against adjacent colours. Gold passes on both browns.
- Check gradient text, such as the "40" (`--gradient-forty`, bronze → ink-deep), at its lowest-contrast point against the actual background. The numeral itself is a graphic, but any text over it is not.
- Text over artwork imagery needs a scrim.
- Thin serif strokes at small sizes read lighter than the ratio suggests. Verify on real devices.

---

## 8. Internationalisation

Details are in [ADR 0006](./decisions/0006-bilingual-content-model.md).

- `Locale = 'vi' | 'en'` (from `LOCALES` in `content/exhibition.ts`). `DEFAULT_LOCALE = 'vi'`. The user's choice is stored in `localStorage` under `vn40.locale` and applied to `<html lang>`. Import `LocaleProvider` and `useLocale` from `@/i18n`. `useLocale()` returns `{ locale, setLocale, toggleLocale }`.
- Phase 1 has no locale in the URL. That means links can't be shared per language, and crawlers only see Vietnamese. When the router arrives in Phase 2, decide on `/en/…` prefixes and `hreflang` (see ADR 0006).
- Vietnamese strings are stored in **Unicode NFC** (precomposed). Text pasted from macOS file names or some design tools may be NFD, which can render diacritics badly in some fonts. A lint or test check should normalise or reject NFD.
- SFU Bembo is a Vietnamese-adapted cut. When adding copy, check that every glyph renders in the brand font, especially stacked diacritics such as ẫ, ậ, ở and ự, with no fallback-font substitution. Small UI text uses `--font-sans` (system fonts, all of which cover Vietnamese).
- Ranges are currently written with a hyphen (`1986-2026`, `21/12/2026 - 03/01/2027`), matching the copy supplied. Typographic convention would use an en dash (-). See §15.
- Organiser names: the header artwork uses the official "Socialist Republic of Viet Nam" forms. Body copy currently uses the short form "Vietnam". The Vietnamese organiser names in `exhibition.ts` are a developer translation. See §15.

---

## 9. SEO and social

Because the site is an SPA, crawlers and social scrapers see only `index.html`, so everything important has to be there statically.

**Already in `index.html`:** `lang="vi"`, a bilingual `<title>`, an English `<meta name="description">` with dates and venue, `theme-color` (`#26201B`), `favicon.svg`, and Open Graph tags (`og:title`, `og:description`, `og:image` with size and alt, `og:locale` `vi_VN` + alternate `en_SG`) plus `twitter:card=summary_large_image`.

**To do before public launch:**

- Make `og:image` an **absolute URL**. Scrapers ignore the current relative `/og-image.png`. This needs the production domain.
- Replace `og-image.png` (currently a 794×525 copy of the key visual, 377 KB) with a purpose-made 1200×630 JPEG/PNG under ~300 KB. Update `og:image:width/height` to match.
- Add JSON-LD `ExhibitionEvent` (schema.org) with name, `startDate`/`endDate` (from `openingDate`/`closingDate`), location (NAFA, Singapore) and organizer.
- Add `apple-touch-icon` and `robots.txt` once there is a production domain. Add a `sitemap.xml` once there is more than one URL.

Per-artwork or per-artist share previews **are not possible** without prerendering. That is the main trigger for revisiting SSR (§11).

---

## 10. Browser support

- Evergreen browsers, current and previous major version: Chrome, Edge, Firefox, Safari on macOS and iOS, and Samsung Internet. In practice this is Vite 8's default build target (`baseline-widely-available`). `vite.config.ts` does not override `build.target`. If it ever does, that becomes the source of truth.
- iOS Safari matters a lot because of mobile traffic in both Singapore and Vietnam. Test there on a real device, especially WebGL memory limits, `100dvh` layouts and font rendering.
- CSS relies on modern features within the target, such as `color-mix()` (used in tokens) and `clamp()`.
- WebGL 2 is required for 3D. Without it, users get the static fallback (§5, rule 5). There is no polyfill and no IE or legacy Edge support.

---

## 11. Rendering strategy: when to revisit SPA/no-SSR

A client-only SPA works while the site is one page, or a few pages whose share previews can all use the same OG tags. Revisit when **any** of these becomes true:

1. Individual artwork or artist pages need their own search results or social previews (title, image, description per URL).
2. Field LCP misses the budget because content waits on JS.
3. Content moves to a CMS and pages must be generated from it.
4. The archive (Phase 3) needs to be crawlable long-term with no JS.

Migration path, from cheapest to most involved. Keep the static-hosting model at every step:

1. **Build-time prerendering inside Vite.** After `vite build`, a script renders each known route to HTML using React 19's `react-dom/static` (`prerender`). It writes route-specific `<head>` tags and lets the client hydrate. This requires the SSR-safe rule in §5.
2. **Move to a Vite-based framework with static output:** React Router v7 framework mode (`prerender` config), or Astro with React islands (3D and GSAP sections as client islands). Components, `content/`, `styles/`, `three/` and `animations/` move over largely unchanged. Mostly `app/` and routing get rewritten.
3. **Full SSR (e.g. Next.js)** only if per-request rendering becomes necessary. Nothing on the roadmap needs it.

Record whichever option is chosen as a new ADR that supersedes the relevant part of ADR 0002.

---

## 12. Deployment

- `npm run build` (`tsc -b && vite build`) writes static files to `dist/`. Any static host or CDN can serve them. The host is not chosen yet. Cloudflare Pages, Netlify, Vercel, S3 + CloudFront and similar all meet the requirements. Since the organisers are government bodies, confirm with them whether a specific domain or host is required.
- **Audience is mostly in Singapore and Vietnam.** Pick a CDN with edge locations in Singapore and in Vietnam (Hanoi / Ho Chi Minh City). Test from both regions before launch.
- Cache headers:
  - `/assets/*` (hashed): `Cache-Control: public, max-age=31536000, immutable`
  - `index.html`, and files in `public/` such as `og-image.png` and `favicon.svg`: `no-cache` (revalidate), or a short max-age.
- Once client-side routing exists, configure an SPA fallback (unknown paths → `index.html` with 200), unless routes are prerendered.
- `VITE_SITE_MODE` is set **per deployment** in the host's build environment ([ADR 0007](./decisions/0007-site-mode-feature-flag.md)). Switching mode means changing the variable and triggering a rebuild. No code change is needed. If it is unset, the mode is `coming-soon`.
- **Netlify** (`netlify.toml`) sets the mode per deploy context: production (`main` → vnfinearts40.com) builds `live` (it built `coming-soon` until the switch in Dec 2026); branch deploys (e.g. `dev` → `dev--<site>.netlify.app`) and deploy previews build `live`. `App.tsx` compares `import.meta.env.VITE_SITE_MODE` at the `import()` site, so a `coming-soon` build contains none of the full site's code. The `?book` preview switch works only under `npm run dev`.
- Enable HTTPS, HTTP/2 or 3, and Brotli. All of these are standard on the hosts above.
- Suggested CI gate: `npm ci && npm run format:check && npm run lint && npm run build` (the build includes the type check).

---

## 13. Roadmap

| Phase           | Site mode                                            | Timing                        | Scope                                                                                                                                                                                                                        |
| --------------- | ---------------------------------------------------- | ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Coming Soon  | `coming-soon`                                        | Now (Dec 2026)                | One page: organisers header, "40" key visual, bilingual title, dates, venue, locale switch. Works fully without 3D.                                                                                                          |
| 2. Live landing | `live` (page: `pages/Live`, currently a placeholder) | Before/at opening, 21/12/2026 | Router added. About (Đổi mới context), Artists (20), Artworks gallery (40), Visit info (NAFA, hours, directions), Press. Optional immersive 3D gallery/viewer, with a non-3D equivalent. Locale-in-URL decision. Test stack. |
| 3. Archive      | `archive` (not implemented yet)                      | After 03/01/2027              | Visit info replaced by "exhibition has ended". Gallery and content stay. Press coverage and catalogue/photos added. URLs from Phase 2 stay valid. Strong candidate for prerendering (§11).                                   |

**Phase 2 URL design is permanent.** Choose slugs such as `/artists/<artist-slug>` and `/works/<work-slug>` (ASCII kebab-case, diacritics stripped) with the archive in mind. Don't break them later.

---

## 14. Conventions

### Naming

| Thing                          | Convention                      | Example                                                              |
| ------------------------------ | ------------------------------- | -------------------------------------------------------------------- |
| React components, page folders | PascalCase                      | `LocaleSwitch.tsx`, `pages/ComingSoon/`                              |
| Hooks                          | `useCamelCase`                  | `usePrefersReducedMotion.ts`                                         |
| Other TS modules               | camelCase                       | `site.ts`, `exhibition.ts`, `localeContext.ts`                       |
| Module-level constants         | `SCREAMING_SNAKE`               | `SITE_MODES`, `LOCALES`, `DEFAULT_LOCALE`                            |
| Asset files                    | kebab-case ASCII, no diacritics | `vung-cao.jpg`, `key-visual-40.png`                                  |
| CSS custom properties          | `--category-name[-variant]`     | `--color-gold`, `--text-lg`, `--space-4`, `--ease-out`, `--z-header` |
| Env vars                       | `VITE_SCREAMING_SNAKE`          | `VITE_SITE_MODE`                                                     |
| Content slugs / URLs           | kebab-case ASCII                | `vung-cao`                                                           |
| localStorage keys              | `vn40.<name>`                   | `vn40.locale`                                                        |

### Component file layout

```
components/LocaleSwitch/
├─ LocaleSwitch.tsx          Named export `LocaleSwitch`
├─ LocaleSwitch.module.css
└─ index.ts                  export { LocaleSwitch } from './LocaleSwitch'
```

- Use named exports everywhere. The exceptions are modules loaded with `React.lazy` (pages and 3D scenes), which need a default export.
- **Pages:** `pages/<Name>/index.tsx` has the page's default export, as `ComingSoon` and `Live` do now. When a page grows, move the body to `<Name>.tsx` + `<Name>.module.css` and keep `index.tsx` as `export { default } from './<Name>'`. Page-only subcomponents stay in the page folder.
- Use one component per file. Keep contexts, constants and hooks out of `.tsx` component files (react-refresh rule, §3).
- Add shared components to `components/index.ts` only if they are cheap. Never re-export anything that imports `three` from a barrel used by non-3D code.
- Import with the `@/` alias (`@/components/LocaleSwitch`, `@/i18n`) and avoid `../../`.

### CSS Modules

- Class names are **camelCase** (`.titleBlock`, `.isActive`), so they read as `styles.titleBlock`.
- Use semantic names that describe the role, not the appearance: `.dates`, not `.goldText`.
- Every colour, font, size, space, duration and ease comes from a token in `tokens.css`. Prefer semantic tokens (`--color-text`, `--color-accent`, `--color-bg`) over brand tokens (`--color-gold`) in components. Raw hex values in a module are a review flag.
- `:global(...)` is only allowed for third-party markup. Global element styles belong in `global.css`.
- State is expressed with `data-*` attributes or a modifier class (`.item[data-active='true']`), not inline styles.
- Breakpoints are mobile-first `min-width` queries using the literal values documented at the top of `tokens.css` (480 / 768 / 1024 / 1440 px).

### Code

- TypeScript `strict` with `noUncheckedIndexedAccess`, `noUnusedLocals/Parameters`, `verbatimModuleSyntax` (use `import type`) and `erasableSyntaxOnly` (no `enum` or `namespace`; use `as const` unions). No `any` unless there is a comment explaining why. Use `as const satisfies` for content objects.
- Keep code SSR-safe (§5).
- Prettier formats everything, including these docs: no semicolons, single quotes, trailing commas, width 100. Run `npm run format` before committing. CI should run `npm run format:check`. ESLint must pass with no warnings before merge.

### Commits

[Conventional Commits](https://www.conventionalcommits.org/): `type(scope): summary`, written in English and in the imperative mood.

- Types: `feat`, `fix`, `perf`, `refactor`, `style`, `docs`, `content`, `chore`, `build`, `test`.
- Scopes (optional): `coming-soon`, `live`, `i18n`, `three`, `animations`, `content`, `styles`, `assets`, `config`.
- Examples: `feat(coming-soon): add locale switch`, `content: add EN copy for venue`, `docs(adr): add 0009 router choice`.
- Put a change that implements or supersedes an ADR in the same commit or PR as the ADR update.

---

## 15. Open questions

These need input from the client or designer. Resolve each before the phase in brackets, then update the content, docs and ADRs.

| #   | Question                                                                                                                                                                                                                                                                                                                                                                       | Owner                 | Affects                    |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------- | -------------------------- |
| 1   | **Vietnamese organiser names** in `content/exhibition.ts` ("Đại sứ quán Việt Nam tại Singapore", "Bộ Ngoại giao Việt Nam") are a developer translation. Confirm the official wording. Also confirm whether the short form ("Embassy of Vietnam in Singapore") or the official form on the header artwork ("…of the Socialist Republic of Viet Nam…") should be used. [Phase 1] | Organisers (Embassy)  | Content, alt text, JSON-LD |
| 2   | **"Vietnam" or "Viet Nam"** in English body copy. The header artwork uses "Viet Nam", while the content uses "Vietnam". [Phase 1]                                                                                                                                                                                                                                              | Organisers            | Content                    |
| 3   | **Vietnamese venue name** "Học viện Mỹ thuật Nanyang (NAFA)" and the VI/EN `intro` line were written by developers. Confirm or replace them. [Phase 1]                                                                                                                                                                                                                         | Organisers / curator  | Content                    |
| 4   | **Hyphen or en dash** in ranges (1986-2026, date range). [Phase 1]                                                                                                                                                                                                                                                                                                             | Designer              | Content                    |
| 5   | **Production domain and host**, including whether a government domain or host is required. Blocks the absolute `og:image` URL, `robots.txt` and the CDN choice. [Phase 1 launch]                                                                                                                                                                                               | Organisers            | `index.html`, deployment   |
| 6   | **SFU Bembo web-embedding licence** for self-hosted woff2. [Phase 1 launch]                                                                                                                                                                                                                                                                                                    | Designer / organisers | Fonts                      |
| 7   | **Higher-resolution assets**: key visual ≥ 1600 px wide, SVG or 2× organisers header and vertical title, and a 1200×630 OG image. [Phase 1]                                                                                                                                                                                                                                    | Designer              | Assets, LCP, SEO           |
| 8   | **Gold on ink contrast**: `#C59E6F` on `#443B36` is 4.4:1 (§7). Is the designer happy with the size and background rules, or should the gold be lightened? [Phase 1]                                                                                                                                                                                                           | Designer              | Tokens                     |
| 9   | **Artwork credits and reproduction rights** for _Vùng cao_ and all 40 works (artist, year, medium, dimensions in both languages). [Phase 2]                                                                                                                                                                                                                                    | Curator               | Content                    |
| 10  | **Embargo**: may Phase 2 content (artist list, works) be publicly fetchable from the CDN before launch? (ADR 0007) [Phase 2]                                                                                                                                                                                                                                                   | Organisers            | Site mode, branching       |
| 11  | **Router, test stack, analytics.** These need ADRs. [Phase 2]                                                                                                                                                                                                                                                                                                                  | Dev team              | Architecture               |
