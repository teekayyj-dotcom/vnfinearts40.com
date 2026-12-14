import { useSyncExternalStore } from 'react'

export type CountdownPhase = 'upcoming' | 'open' | 'closed'

export interface CountdownParts {
  days: number
  hours: number
  minutes: number
  seconds: number
}

export interface CountdownState extends CountdownParts {
  phase: CountdownPhase
  /** Milliseconds until the opening (0 once open). */
  remainingMs: number
}

const SECOND = 1000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/**
 * A shared one-second clock. Ticks are aligned to wall-clock second boundaries
 * so every subscriber flips its digits together.
 */
function subscribeToSeconds(onTick: () => void) {
  let interval: number | undefined
  const timeout = window.setTimeout(
    () => {
      onTick()
      interval = window.setInterval(onTick, SECOND)
    },
    SECOND - (Date.now() % SECOND),
  )
  return () => {
    window.clearTimeout(timeout)
    if (interval !== undefined) window.clearInterval(interval)
  }
}

/** The current time, floored to the second: stable between ticks. */
const getSecondSnapshot = () => Math.floor(Date.now() / SECOND) * SECOND
const getServerSnapshot = () => 0

export function splitDuration(ms: number): CountdownParts {
  const clamped = Math.max(0, ms)
  return {
    days: Math.floor(clamped / DAY),
    hours: Math.floor((clamped % DAY) / HOUR),
    minutes: Math.floor((clamped % HOUR) / MINUTE),
    seconds: Math.floor((clamped % MINUTE) / SECOND),
  }
}

/**
 * Live countdown to `opening`, then the open/closed phase until and after `closing`.
 * Both are ISO 8601 strings with an explicit offset, so the result is time-zone independent.
 */
export function useCountdown(opening: string, closing: string): CountdownState {
  const now = useSyncExternalStore(subscribeToSeconds, getSecondSnapshot, getServerSnapshot)
  const openingMs = Date.parse(opening)
  const closingMs = Date.parse(closing)

  const remainingMs = Math.max(0, openingMs - now)
  const phase: CountdownPhase = now < openingMs ? 'upcoming' : now <= closingMs ? 'open' : 'closed'

  return { phase, remainingMs, ...splitDuration(remainingMs) }
}
