# 0004. GSAP for DOM and timeline animation

- **Status:** Accepted
- **Date:** 2026-12-14

## Context

The site uses art-directed motion: an intro reveal of the "40" key visual and title, scroll-linked sections in Phase 2, and choreographed camera moves in a possible 3D gallery. That needs sequenced timelines, scroll triggers and precise easing. Simple CSS transitions don't cover it well.

In React, animation libraries have two common problems. Tweens and ScrollTriggers leak after unmount, and they run twice under StrictMode. Also, when two systems (e.g. GSAP and R3F's render loop) write the same property, the result jitters.

## Decision

- Use **GSAP** (3.15 at scaffold) with **`@gsap/react`** (2.1). Components animate inside **`useGSAP(() => { … }, { scope: ref, dependencies: [...] })`**. Its internal `gsap.context()` reverts every tween, timeline and ScrollTrigger on unmount. Animations triggered from event handlers are wrapped in `contextSafe`.
- **Configure GSAP once, in `src/animations/gsap.ts`.** It calls `gsap.registerPlugin(useGSAP)`, plus any plugins that are actually used (add `ScrollTrigger` etc. there when first needed). It sets `gsap.defaults({ ease: 'power3.out', duration: 0.8 })`, which mirrors the CSS tokens `--ease-out` and `--duration-slow`, so change them together. It re-exports `{ gsap, useGSAP }`. Feature code imports both from `@/animations/gsap`, never directly from `'gsap'` or `'@gsap/react'`. This guarantees registration and defaults have been applied, and keeps unused plugins out of the bundle.
- **Ownership rule:**
  - **GSAP owns DOM and timeline animation**, applied to elements React has rendered.
  - **R3F `useFrame` owns per-frame 3D** (continuous motion, shader uniforms).
  - **GSAP may tween three.js object properties for choreographed moments**, e.g. a camera move to a selected artwork. While such a tween runs, no `useFrame` code writes the same property. The preferred pattern is for GSAP to tween a proxy (`{ t: 0 }`) and for `useFrame` to read it.
  - GSAP never adds or removes DOM nodes, and never animates a style property that React also sets on the same element.
- **Reduced motion.** Wrap motion in `gsap.matchMedia()` with `(prefers-reduced-motion: no-preference)`. Under `reduce`, set elements directly to their final state (`gsap.set`) or use a short opacity-only fade. Content must never depend on an animation finishing in order to be visible or usable.
- Plain CSS transitions are still fine for simple hover and focus states. Not everything needs GSAP.

## Consequences

- Animations clean up reliably on unmount and route changes, and survive StrictMode double mounting.
- One timeline model covers DOM and choreographed 3D, so intro sequences can coordinate both.
- Adds GSAP core (~25 KB gzip) plus each registered plugin to the initial bundle if the first page animates. This is within budget. Review it when adding plugins.
- **Licence:** GSAP is free to use, including the formerly paid plugins, under its own standard licence, which is not MIT. Check the current licence terms before adding plugins, and note any change in a new ADR.
- Developers must learn the ownership rule. Reviewers should flag any property written by both GSAP and `useFrame`.

## Alternatives considered

- **Motion (formerly Framer Motion).** Ergonomic for component enter/exit and layout animation. It is weaker for long, art-directed timelines and scroll choreography, and it has no story for tweening three.js objects alongside DOM.
- **CSS animations and the Web Animations API only.** No dependency, but sequencing and scroll-linked work get verbose. Scroll-driven CSS animations aren't yet supported reliably across our browser targets.
- **react-spring / @react-spring/three.** Physics-based and good for 3D props, but timeline sequencing is awkward. It would also be a second animation model next to whatever drives the DOM.
- **Lenis or another smooth-scroll library.** Not adopted. Native scrolling is kept for accessibility and performance. Revisit only if Phase 2 design requires it, and respect reduced motion if it is added.
