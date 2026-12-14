import organisersLockup from '@/assets/brand/organisers-header.png'
import styles from './OrganisersHeader.module.css'

interface OrganisersHeaderProps {
  /** Names the emblem and both organisations, in the current locale. */
  alt: string
  className?: string
}

/** The official organisers' lockup (national emblem, embassy and ministry). */
export function OrganisersHeader({ alt, className }: OrganisersHeaderProps) {
  return (
    <img
      src={organisersLockup}
      alt={alt}
      width={524}
      height={70}
      decoding="async"
      className={className ? `${styles.lockup} ${className}` : styles.lockup}
    />
  )
}
