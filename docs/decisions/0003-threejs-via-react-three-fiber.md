# 0003. three.js via React Three Fiber and drei

- **Status:** Accepted
- **Date:** 2026-12-14

## Context

Later phases may include an immersive 3D presentation of the 40 works: a virtual gallery, a viewer for sculptures, or 3D treatment of the "40" mark. Phase 1 may use light ambient 3D, but must work fully without it.

Risks with WebGL on a marketing site:

- **Bundle weight.** three.js alone is about 150 KB gzip.
- **Resource leaks.** Geometries, textures and render targets that aren't disposed leak GPU memory across route changes. Leaks also appear under React 19 StrictMode, which mounts effects twice.
- **Battery and thermals.** A render loop that runs while off-screen or in a background tab wastes power.
- **Mobile GPUs.** Rendering at DPR 3 on phones costs a lot. iOS Safari is strict about WebGL memory.
- **Accessibility.** Canvas content is invisible to assistive technology, and continuous motion can harm users with vestibular disorders.

## Decision

Use **three.js through `@react-three/fiber` (R3F) and `@react-three/drei`** (three 0.187, R3F 9.8, drei 10.7 at scaffold; R3F 9 is the React 19 line), with these rules:

1. **Location.** All 3D code lives in `src/three/` (`scenes/`, `shaders/`). Only files there may value-import `three` or `@react-three/*`. Elsewhere only `import type` is allowed.
2. **Lazy loading.** Scenes are default exports loaded with `React.lazy(() => import('@/three/scenes/…'))` behind `<Suspense>`. The 3D chunk must never be in the initial bundle. `src/three/index.ts` is a barrel. Lazy-import scenes by their own path, not through the barrel (which would bundle all scenes together), and never import `@/three` statically from non-3D code.
3. **One `<Canvas>` per page.** Several viewports share it through drei `<View>`.
4. **DPR cap.** `<Canvas dpr={[1, 2]}>`. Heavy scenes add `<PerformanceMonitor>`/`<AdaptiveDpr>`.
5. **Don't render when no one sees it.** `frameloop` becomes `'never'` when the canvas is out of view (IntersectionObserver) or `document.hidden` is true. Scenes that only change on interaction use `frameloop="demand"` + `invalidate()`.
6. **Static fallback.** A static image, usually the same asset as the LCP image, renders first. The canvas mounts only if WebGL 2 is available **and** `usePrefersReducedMotion()` (`src/hooks/`) returns false. Otherwise the image stays. An immersive gallery must also have an equivalent non-3D list or grid.
7. **Textures (Phase 2+).** Size them to display (longest edge ≤ 2048 px, ≤ 1024 px for mobile variants) and compress them: KTX2/Basis via drei `useKTX2`, or WebP. Models are glTF/GLB, Draco- or Meshopt-compressed. Decoder/transcoder files (Basis, Draco) are **self-hosted from `public/`** under stable paths, not loaded from a third-party CDN.
8. **Colours from tokens.** Brand colours are read from CSS custom properties (`getComputedStyle(document.documentElement).getPropertyValue('--color-gold')`) and passed to `THREE.Color`, which treats CSS colour strings as sRGB. See ADR 0005. Only resolve hex-valued brand tokens this way. Semantic tokens defined with `color-mix()` resolve to strings `THREE.Color` may not parse.
9. **Per-frame work** goes in `useFrame` and mutates refs. It never calls React `setState` per frame. For how GSAP interacts with 3D, see ADR 0004.
10. **Disposal.** Rely on R3F's automatic disposal for JSX-created objects. Anything created imperatively is disposed in effect cleanup.

## Consequences

- Scenes are declarative and composable, and they follow React's mount/unmount lifecycle. That makes leaks much less likely and lets 3D share state (locale, selected artwork) with the rest of the app through ordinary props and context.
- drei provides tested helpers (camera controls, `useGLTF`, `useKTX2`, `View`, `PerformanceMonitor`, `Html`) that we don't need to write.
- The lazy 3D chunk is large (three + R3F + drei is roughly 200–300 KB gzip, depending on drei imports). It is acceptable only because it is lazy and optional. Import drei helpers by name so tree-shaking works.
- R3F major versions follow React majors. Upgrade them together.
- Every 3D feature costs extra: a fallback image, a reduced-motion path and, for galleries, a non-3D equivalent. Budget for this when estimating.

## Alternatives considered

- **Imperative three.js in a `useEffect`.** It has no extra dependency and gives full control. But we would have to write lifecycle, resize, disposal and event handling ourselves, and these are the usual sources of leaks. It also gets messy as scenes grow.
- **Babylon.js.** A capable engine, but heavier, and its React bindings are less maintained. Not worth it for gallery-style scenes.
- **Spline, model-viewer and other embeds.** Fast for a single object, but they limit art direction, add third-party runtime or hosting, and are hard to integrate with GSAP choreography. `<model-viewer>` remains an option for a simple sculpture turntable if the full gallery is cut.
- **No 3D; video or image sequences.** This is the fallback strategy anyway. It could be the final answer if Phase 2 time runs short, and the architecture does not depend on 3D existing.
