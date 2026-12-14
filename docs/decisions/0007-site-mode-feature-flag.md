# 0007. Site mode switch via `VITE_SITE_MODE`

- **Status:** Accepted
- **Date:** 2026-12-14

## Context

The site has distinct public phases:

1. **Coming Soon.** A single page, live now.
2. **Live.** The full landing page, around the opening on 21/12/2026.
3. **Archive.** After the exhibition closes on 03/01/2027.

Phase 2 work has to merge into the main branch while production still shows the Coming Soon page. Switching should be simple, low-risk and reversible. The organisers may ask to delay or advance the switch at short notice. The Coming Soon visitor also shouldn't download code for pages they can't see.

## Decision

- An environment variable **`VITE_SITE_MODE`** takes one of `coming-soon` | `live`. `archive` will be added for Phase 3.
- **`src/config/site.ts`** is the only reader:

  ```ts
  export const SITE_MODES = ['coming-soon', 'live'] as const
  export type SiteMode = (typeof SITE_MODES)[number]
  export const siteMode: SiteMode = resolveSiteMode(import.meta.env.VITE_SITE_MODE)
  ```

  The value is trimmed and validated. A missing value falls back to `'coming-soon'`, the safe public state, silently. An unknown value also falls back, with a `console.warn` in development. `src/vite-env.d.ts` declares the variable's type. `.env.example` documents it.

- **`App.tsx`** maps the mode to a page loaded with `React.lazy`: `pages/ComingSoon` or `pages/Live`, which is a placeholder that grows into the Phase 2 site. The unselected page is never requested.
- The value is set **per deployment** in the host's build environment, or in `.env.local` for development. `.env.example` documents it. To switch production: change the variable and trigger a rebuild/redeploy. To roll back: set it back and redeploy.

## Consequences

- Going live is a configuration change, not a code change or a long-lived branch. Phase 2 can be merged and previewed early (e.g. a preview deployment with `VITE_SITE_MODE=live`) while production stays on Coming Soon.
- **It is build-time, not runtime.** Vite inlines `import.meta.env.*` during the build, so flipping the mode always requires a rebuild. This is intentional: there is no runtime config fetch and no flash of the wrong page.
- **Unreleased content is in `dist/`.** `siteMode` is computed at runtime by `resolveSiteMode()`, so the bundler can't drop the unused branch. Both `ComingSoon` and `Live` chunks are emitted in every build, and are publicly fetchable from the CDN even though they are never requested. This is fine while `Live` is a placeholder. If Phase 2 content is embargoed (e.g. the artist list before an announcement), either:
  - make the check statically analysable at the import site, with the `lazy()` calls inside the branches, e.g. `const Page = import.meta.env.VITE_SITE_MODE === 'live' ? lazy(() => import('@/pages/Live')) : lazy(() => import('@/pages/ComingSoon'))`. Vite inlines the env value, Rollup folds the comparison and drops the dead `import()`. Confirm by searching `dist/` for a known Phase 2 string before deploying. Or:
  - keep embargoed content off the deployed branch until release.
- Each new mode needs to be added in three places: `SITE_MODES` (which also updates the type), `vite-env.d.ts`, and the `App` mapping. The current `App` uses a two-way ternary (`coming-soon` → ComingSoon, anything else → Live). When `archive` is added, replace it with an exhaustive `switch` so TypeScript flags any missed case.
- Phase 2 adds a router. Site mode then selects a route table or root layout rather than a single page.

## Alternatives considered

- **Git branches per phase** (deploy `coming-soon` branch, then switch to `main`). This leads to long-lived divergence and painful merges, and rollback means redeploying an old branch.
- **Runtime config** (`/config.json` fetched at startup). The switch would need no rebuild, but every visit pays an extra request and must handle loading or failure states. It also risks briefly showing the wrong page. Not worth it, since builds take seconds.
- **Date-based automatic switch** (`if (now > opening) …`). Depends on client clocks, can't be overridden if the date moves, and is hard to test. Mode stays explicit. A date can still drive content inside a mode, e.g. "Opens in N days".
- **Third-party feature-flag service.** Overkill for three states with no per-user targeting.
