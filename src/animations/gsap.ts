/**
 * The single entry point for GSAP in this app.
 * Import `gsap` / `useGSAP` from here (never from 'gsap' directly) so plugins are
 * registered exactly once and defaults stay consistent with the CSS motion tokens
 * (--ease-out / --duration-* in styles/tokens.css).
 *
 * To add a plugin: import it here and add it to registerPlugin(), e.g.
 *   import { ScrollTrigger } from 'gsap/ScrollTrigger'
 *   gsap.registerPlugin(useGSAP, ScrollTrigger)
 */
import { useGSAP } from '@gsap/react'
import { gsap } from 'gsap'
import { ScrollToPlugin } from 'gsap/ScrollToPlugin'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(useGSAP, ScrollTrigger, ScrollToPlugin)

/** Shared eases and durations (seconds). Mirrors the motion tokens in styles/tokens.css. */
export const motion = {
  ease: {
    out: 'power3.out', // --ease-out
    inOut: 'power3.inOut', // --ease-in-out
    gentle: 'power2.inOut', // long, ambient moves (shader reveals)
  },
  duration: {
    fast: 0.2, // --duration-fast
    base: 0.4, // --duration-base
    slow: 0.8, // --duration-slow
    slower: 1.2, // --duration-slower
  },
} as const

/** Media query under which GSAP code may animate (see ARCHITECTURE §5, rule 8). */
export const MOTION_OK = '(prefers-reduced-motion: no-preference)'

gsap.defaults({
  ease: motion.ease.out,
  duration: motion.duration.slow,
})

export { gsap, ScrollTrigger, useGSAP }
