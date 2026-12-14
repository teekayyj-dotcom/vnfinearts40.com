# 0005. CSS Modules and CSS custom-property design tokens

- **Status:** Accepted
- **Date:** 2026-12-14

## Context

The visual identity is specific:

- warm dark brown ink as the ground
- muted gold for type and rules
- a bronze gradient on the large "40" mark
- the serif **SFU Bembo** (Medium 500, Bold 700), a Vietnamese-capable cut

Final values sampled from the designer's files (`interface/`) at scaffold time:

| Token              | Value                     | Source / use                                                                     |
| ------------------ | ------------------------- | -------------------------------------------------------------------------------- |
| `--color-ink`      | `#443B36`                 | Solid swatch (Asset 4/5). Surfaces                                               |
| `--color-ink-deep` | `#26201B`                 | Darkest stop of the "40" gradient. Page background (`--color-bg`), `theme-color` |
| `--color-gold`     | `#C59E6F`                 | Title lettering in the key-visual circle. Accent and focus                       |
| `--color-bronze`   | `#A58370`                 | Top stop of the "40" gradient                                                    |
| `--color-paper`    | `#F4EFE8`                 | Warm off-white. Body text (`--color-text`)                                       |
| `--color-cream`    | `#E0D0B0`                 | Organiser lockup and vertical-title text (Asset 1/3)                             |
| `--gradient-forty` | bronze → ink-deep, 180deg | The "40" numeral                                                                 |

Layouts are art-directed (the vertical title strip, the circular collage inside the "40") rather than grid-template driven. The same brand colours may need to appear in three.js materials and shaders. The Phase 1 page must load quickly on mobile networks in Singapore and Vietnam.

## Decision

- **Design tokens** are CSS custom properties on `:root` in `src/styles/tokens.css`. They come in two tiers:
  - **Brand tokens**, the raw palette above.
  - **Semantic tokens**, which components should use: `--color-bg`, `--color-surface`, `--color-text`, `--color-text-muted`, `--color-accent`, `--color-border`, `--color-focus`, `--color-selection-*`.

  Other categories:
  - Typography: `--font-serif` (SFU Bembo with Iowan Old Style/Palatino/Georgia fallbacks), `--font-sans` (system stack for small UI text), `--font-weight-medium`/`-bold`, the fluid `--text-xs` … `--text-4xl` and `--text-display` scale via `clamp()` for 360 → 1440 px viewports, plus `--leading-*` and `--tracking-*`.
  - Spacing: `--space-1` … `--space-10` (4 px base), `--space-gutter`, `--content-max`, `--content-narrow`.
  - `--radius-*`, `--border-hairline` and `--z-*`.
  - Motion: `--ease-out`, `--ease-in-out`, `--duration-*`, mirroring the GSAP defaults (ADR 0004).
  - Breakpoints (480/768/1024/1440 px) are documented as comments, because custom properties can't be used in media queries.

- **Component styles are CSS Modules** (`*.module.css`) next to their component, with camelCase class names. They reference tokens and never hard-code brand values.
- **Global CSS** is limited to `src/styles/`. `fonts.css` holds `@font-face`. `global.css` holds the reset, base element styles, the focus ring and reduced-motion defaults. `index.css` imports tokens → fonts → global, and is imported once in `main.tsx`.
- **Sharing with three.js.** 3D code reads token values at scene init with `getComputedStyle(document.documentElement).getPropertyValue('--color-gold').trim()` and passes them to `new THREE.Color(...)`. If shaders need many values, a small helper in `src/three/` reads them together. Tokens remain the single source of truth.
- No Tailwind, no CSS-in-JS, no Sass. Modern CSS (nesting, `clamp()`, `:has()`, container queries) covers the needs and is within the browser targets.

## Consequences

- Zero runtime styling cost. Styles ship as static, cacheable CSS.
- Art direction is easy to express: arbitrary positioning, `writing-mode`, `mix-blend-mode`, `background-clip: text` for the bronze gradient, without fighting a utility vocabulary.
- Brand changes are made once in `tokens.css` and reach DOM and 3D. Components that use semantic tokens pick up re-mappings (e.g. a lighter background in a future archive mode) without being edited.
- `color-mix()` in semantic tokens needs a modern browser. It is within the Vite 8 default target. Three.js code should read hex brand tokens, not `color-mix()` ones (ADR 0003).
- Discipline is enforced in code review: no raw hex values in modules, every value comes from a token.
- Reading tokens from computed style happens at runtime. If a token changes while a scene is mounted (e.g. a future theme switch), the scene must re-read it. No such feature is planned.
- **Contrast constraint.** `--color-gold` on the page background `--color-ink-deep` is 6.5:1, which passes AA. On the `--color-ink` surface it is **4.4:1, which fails AA for normal-size text**. Gold text on `--color-ink` is allowed only at large-text sizes. `--color-bronze` on `--color-ink` (3.2:1) is decoration or large text only. The full table is in ARCHITECTURE §7. Re-measure whenever a colour token changes.

## Alternatives considered

- **Tailwind CSS.** Fast for standard UI. For bespoke, art-directed layouts it pushes complex one-offs into arbitrary-value classes, and its theme config would duplicate the tokens that three.js also needs.
- **CSS-in-JS (styled-components, Emotion).** Has runtime cost and adds to the JS budget. It also fits awkwardly with React 19 streaming/SSR if we migrate later.
- **Zero-runtime CSS-in-TS (vanilla-extract, Panda).** Gives typed tokens, but adds build complexity for a small team. Worth reconsidering if token count grows a lot or typed tokens become valuable in 3D code.
- **Sass.** Native CSS now has nesting and custom properties. Sass variables are compile-time only and can't be read by three.js at runtime.
