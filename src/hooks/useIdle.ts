import { useEffect, useState } from 'react'

/**
 * Becomes true once the page has loaded and the main thread is idle,
 * so non-critical work (e.g. a WebGL scene) never competes with first paint.
 */
export function useIdle(enabled = true, timeout = 1500): boolean {
  const [idle, setIdle] = useState(false)

  useEffect(() => {
    if (!enabled) return
    let idleHandle: number | undefined
    let timeoutHandle: number | undefined

    const schedule = () => {
      if (typeof window.requestIdleCallback === 'function') {
        idleHandle = window.requestIdleCallback(() => setIdle(true), { timeout })
      } else {
        timeoutHandle = window.setTimeout(() => setIdle(true), 200)
      }
    }

    if (document.readyState === 'complete') schedule()
    else window.addEventListener('load', schedule, { once: true })

    return () => {
      window.removeEventListener('load', schedule)
      if (idleHandle !== undefined) window.cancelIdleCallback(idleHandle)
      if (timeoutHandle !== undefined) window.clearTimeout(timeoutHandle)
    }
  }, [enabled, timeout])

  return idle
}
