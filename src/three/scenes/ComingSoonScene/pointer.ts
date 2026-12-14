import type { RefObject } from 'react'

/** Latest pointer state, written by a window listener and read in useFrame. */
export interface PointerState {
  /** -1..1 relative to the window centre (for parallax). */
  x: number
  y: number
  /** 0..1 relative to the canvas, y down (for the light). */
  canvasX: number
  canvasY: number
  /** performance.now() of the last move; 0 if the pointer never moved. */
  lastMove: number
}

export type PointerRef = RefObject<PointerState>

export const createPointerState = (): PointerState => ({
  x: 0,
  y: 0,
  canvasX: 0.5,
  canvasY: 0.5,
  lastMove: 0,
})
