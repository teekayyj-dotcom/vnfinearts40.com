# 0002. Vite + React 19 + TypeScript, static SPA

- **Status:** Accepted
- **Date:** 2026-12-14

## Context

- Phase 1 is a single Coming Soon page that must ship within days. The exhibition opens on 21/12/2026.
- Later phases add a multi-section landing page, a gallery of 40 works with 20 artists, possibly an immersive 3D viewer, and then a long-lived archive.
- The site is mostly visual and interactive (three.js, GSAP). The R3F and GSAP React bindings, and the React ecosystem around them, are the most mature option for this kind of work.
- There is no backend, no user data and no per-request logic. The organisers need hosting that is cheap and reliable, and that a successor team can move to another provider easily.
- Search visibility matters for the exhibition as a whole (title, dates, venue). In Phase 1 it does not matter for individual artworks.

## Decision

- **Vite** (8.4 at scaffold) with `@vitejs/plugin-react` as the build tool and dev server. Node 22 (`.nvmrc`).
- **React 19** (19.3 at scaffold) for UI, rendered in `StrictMode`.
- **TypeScript** `~6.0.3` with `strict`, `noUncheckedIndexedAccess`, `noUnusedLocals`, `noUnusedParameters`, `verbatimModuleSyntax` and `erasableSyntaxOnly` (`tsconfig.app.json`).
- **npm**, with `package-lock.json` committed.
- **Client-rendered SPA, static build** (`dist/`), deployable to any static host or CDN. **No SSR** for now.
- **Tooling:** ESLint 10 flat config (`eslint.config.js`: `@eslint/js`, typescript-eslint, react-hooks, react-refresh, then `eslint-config-prettier` last), and Prettier 3 (`.prettierrc`: no semicolons, single quotes, trailing commas, width 100). ESLint does not enforce formatting. `interface/` and `dist/` are ignored by both. Path alias `@/` → `src/`, configured in both `tsconfig.app.json` and `vite.config.ts`.
- **Scripts:** `dev`, `build` (`tsc -b && vite build`), `preview`, `lint`, `format`, `format:check`, `typecheck` (`tsc -b`).

### Scaffold notes

- The Vite React template now ships **oxlint**. It was replaced with ESLint so the project uses the standard typescript-eslint/react-hooks/react-refresh setup. oxlint can be added later as a fast pre-pass if linting becomes slow.
- **TypeScript is pinned to `~6.0.3`** (patch updates only). typescript-eslint 8.75 supports TypeScript `>=4.8.4 <6.1.0`. TS 6.1+ and the native TS 7 compiler would produce unsupported-version warnings or parse failures. **Revisit** when a typescript-eslint release supports a newer TS: upgrade both in one PR and run `npm run typecheck && npm run lint`.

## Consequences

- The dev server starts fast with HMR, the config is small, and the stack is well known. A new developer can be productive quickly.
- The deploy target is plain files: no server to patch and no runtime cost, so any CDN works.
- Code splitting with `React.lazy` and dynamic `import()` keeps the 3D chunk and unused pages out of the initial load.
- **SEO limit:** crawlers and social scrapers see one static `index.html`. Each page can't have its own title, description or OG image. This is acceptable while the site has one page or a few pages.
- No server means no server-side redirects, auth or form handling. Any such needs would use the host's features (redirect rules) or a third-party service.
- All code must be **SSR-safe** (no browser globals at module top level), so the migration below stays cheap.

### When to revisit SSR, and how

Triggers (any one is enough):

1. Individual artwork or artist pages need to be indexed, or need their own social previews.
2. Field LCP exceeds 2.5 s at p75 because content waits on JS.
3. Content moves to a CMS and pages are generated from it.
4. The Phase 3 archive needs to be crawlable long-term without JS.

Migration path, keeping static output at each step:

1. **Prerender known routes at build time** with React 19 `react-dom/static` `prerender()`, writing route-specific `<head>`, and hydrate on the client.
2. **Move to a Vite-based framework with static generation:** React Router v7 framework mode (`prerender`) or Astro with React islands. `components/`, `content/`, `styles/`, `three/` and `animations/` carry over. Routing and `app/` are rewritten.
3. **Full SSR framework** (e.g. Next.js) only if per-request rendering is needed. Nothing currently planned needs it.

The chosen step gets its own ADR, which supersedes the "No SSR" part of this one.

## Alternatives considered

- **Next.js.** It gives SSR and SSG from the start, but brings more framework surface: server/client component boundaries, which complicate R3F and GSAP code that is client-only by nature. It also brings host-specific deploy features we don't need for Phase 1. Could be adopted later through the migration path.
- **Astro + React islands.** A strong fit for a content-heavy archive. For Phase 1 it adds a second component model for little gain. It remains the leading candidate if trigger 1 or 4 fires.
- **React Router v7 framework mode from day one.** Prerendering would come built in, but the extra setup isn't justified for a single page. This is the most likely migration target.
- **Plain HTML/CSS/JS, no framework.** The fastest option for one page, but it would be thrown away in Phase 2, and the R3F bindings need React.
- **pnpm / Yarn.** Both are fine. npm was chosen because it needs no extra install for future maintainers.
