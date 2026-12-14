# Architecture Decision Records

Each file records one significant decision: its context, what was decided, the consequences, and the options that were rejected. The process is described in [0001](./0001-record-architecture-decisions.md). For the current overall picture, see [`../ARCHITECTURE.md`](../ARCHITECTURE.md).

## Index

| #                                               | Title                                                    | Status   | Date       |
| ----------------------------------------------- | -------------------------------------------------------- | -------- | ---------- |
| [0001](./0001-record-architecture-decisions.md) | Record architecture decisions                            | Accepted | 2026-12-14 |
| [0002](./0002-vite-react-typescript.md)         | Vite + React 19 + TypeScript, static SPA                 | Accepted | 2026-12-14 |
| [0003](./0003-threejs-via-react-three-fiber.md) | three.js via React Three Fiber and drei                  | Accepted | 2026-12-14 |
| [0004](./0004-gsap-for-animation.md)            | GSAP for DOM and timeline animation                      | Accepted | 2026-12-14 |
| [0005](./0005-css-modules-and-design-tokens.md) | CSS Modules and CSS custom-property design tokens        | Accepted | 2026-12-14 |
| [0006](./0006-bilingual-content-model.md)       | Bilingual content as typed objects, with no i18n library | Accepted | 2026-12-14 |
| [0007](./0007-site-mode-feature-flag.md)        | Site mode switch via `VITE_SITE_MODE`                    | Accepted | 2026-12-14 |
| [0008](./0008-asset-pipeline.md)                | Asset pipeline: designer sources vs production assets    | Accepted | 2026-12-14 |

### Decisions expected soon (not yet written)

- Router choice and URL scheme, including whether the locale goes in the URL (Phase 2)
- Test stack (likely Vitest + Testing Library + Playwright)
- Hosting provider and domain
- Analytics (privacy-respecting, or none)
- Prerendering, when an ADR 0002 trigger fires
- TypeScript upgrade beyond `~6.0`, when typescript-eslint supports it (constraint noted in ADR 0002)

## Process

1. Copy the template below to `NNNN-short-kebab-title.md`, using the next free number.
2. Start with `Status: Proposed`. Open a PR containing the ADR (and the implementation, if it's small).
3. When the PR is merged, set the status to `Accepted` and add a row to the index above.
4. To change a past decision, write a new ADR. Set the old one's status to `Superseded by NNNN` and leave the rest of it as it was.
5. Update `../ARCHITECTURE.md` if the summary there changes.

## Template

```markdown
# NNNN. Title in sentence case

- **Status:** Proposed | Accepted | Deprecated | Superseded by NNNN
- **Date:** YYYY-MM-DD

## Context

What problem or force makes a decision necessary now? List the constraints
(phase, deadline, budget, a11y, hosting) and the facts a reader needs. Neutral, no solution yet.

## Decision

What we will do, stated as concrete rules ("All X live in Y", "We use Z for W").
Include config or code snippets only where the exact form matters.

## Consequences

What becomes easier, what becomes harder, new obligations, risks.
Include **revisit triggers**: the conditions under which this decision should be reopened.

## Alternatives considered

- **Option A.** Why not chosen.
- **Option B.** Why not chosen, or under what conditions it would win.
```
