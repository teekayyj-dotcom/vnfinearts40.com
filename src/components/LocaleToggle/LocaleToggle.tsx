import type { Locale } from '@/content/exhibition'
import type { LocaleOption } from '@/content/ui'
import styles from './LocaleToggle.module.css'

interface LocaleToggleProps {
  locale: Locale
  onChange: (locale: Locale) => void
  /** Options in display order; each is labelled in its own language. */
  options: Record<Locale, LocaleOption>
  /** Accessible name of the group, in the current locale. */
  groupLabel: string
  className?: string
}

/** A two-state language switch: "VI | EN". Each option is a real toggle button. */
export function LocaleToggle({
  locale,
  onChange,
  options,
  groupLabel,
  className,
}: LocaleToggleProps) {
  const entries = Object.entries(options) as [Locale, LocaleOption][]

  return (
    <div
      role="group"
      aria-label={groupLabel}
      className={className ? `${styles.toggle} ${className}` : styles.toggle}
    >
      {entries.map(([code, option], index) => (
        <span key={code} className={styles.item}>
          {index > 0 && (
            <span className={styles.divider} aria-hidden="true">
              |
            </span>
          )}
          <button
            type="button"
            lang={code}
            className={styles.button}
            aria-pressed={locale === code}
            onClick={() => onChange(code)}
          >
            {option.short}
            <span className="visually-hidden"> - {option.name}</span>
          </button>
        </span>
      ))}
    </div>
  )
}
