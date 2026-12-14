/**
 * Public contract of the Coming Soon scene. Kept free of `three` imports so the
 * page can `import type` it without pulling three.js into the initial bundle.
 */
import type { RefObject } from 'react'

/** Plain object tweened by GSAP and read by the scene every frame (single writer per value). */
export interface SceneIntro {
  /** 0 → 1: the painterly light sweep across the key visual and the dust fading in. */
  reveal: number
}

/** How far the canvas extends beyond the key-visual image, as a fraction of its size per side. */
export interface SceneBleed {
  x: number
  y: number
}

export interface ComingSoonSceneProps {
  /** URL of the key-visual image (the same one the static <img> shows). */
  src: string
  /** Intrinsic width / height of the key visual. */
  aspect: number
  bleed: SceneBleed
  intro: RefObject<SceneIntro>
  /** Called once the first frame with the texture has been drawn. */
  onReady?: () => void
  /** Called if the WebGL context is lost; the page falls back to the static image. */
  onError?: () => void
  className?: string
}
