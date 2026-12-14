import type { CountdownUnit } from '@/content/ui'
import type { CountdownParts } from '@/hooks/useCountdown'
import styles from './Countdown.module.css'

const UNITS: readonly CountdownUnit[] = ['days', 'hours', 'minutes', 'seconds']

interface CountdownProps {
  parts: CountdownParts
  /** Visible lead-in, e.g. "Opening in". */
  heading: string
  /** Short visible label under each figure. */
  unitLabels: Record<CountdownUnit, string>
  /**
   * Full sentence for assistive tech. It should change at most once a minute:
   * it sits in a polite live region, and the ticking figures are aria-hidden.
   */
  announcement: string
  className?: string
}

const pad = (value: number) => String(value).padStart(2, '0')

export function Countdown({ parts, heading, unitLabels, announcement, className }: CountdownProps) {
  return (
    <div className={className ? `${styles.countdown} ${className}` : styles.countdown}>
      <p className={styles.heading} aria-hidden="true">
        {heading}
      </p>
      <div className={styles.units} aria-hidden="true">
        {UNITS.map((unit) => (
          <div key={unit} className={styles.unit}>
            <span className={styles.value}>{pad(parts[unit])}</span>
            <span className={styles.label}>{unitLabels[unit]}</span>
          </div>
        ))}
      </div>
      <p className="visually-hidden" aria-live="polite" aria-atomic="true">
        {announcement}
      </p>
    </div>
  )
}
