import { useState } from 'react'

function detectWebGL2(): boolean {
  if (typeof document === 'undefined') return false
  try {
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('webgl2')
    if (!context) return false
    // Free the probe context straight away; browsers cap live contexts.
    context.getExtension('WEBGL_lose_context')?.loseContext()
    return true
  } catch {
    return false
  }
}

/** True when the browser can create a WebGL 2 context (checked once per mount). */
export function useWebGLAvailable(): boolean {
  const [available] = useState(detectWebGL2)
  return available
}
