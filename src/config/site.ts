export const SITE_MODES = ['coming-soon', 'live'] as const
export type SiteMode = (typeof SITE_MODES)[number]

const DEFAULT_SITE_MODE: SiteMode = 'coming-soon'

function isSiteMode(value: unknown): value is SiteMode {
  return typeof value === 'string' && (SITE_MODES as readonly string[]).includes(value)
}

function resolveSiteMode(raw: string | undefined): SiteMode {
  const value = raw?.trim()
  if (isSiteMode(value)) return value
  if (value && import.meta.env.DEV) {
    console.warn(
      `[site] Unknown VITE_SITE_MODE "${value}", falling back to "${DEFAULT_SITE_MODE}".`,
    )
  }
  return DEFAULT_SITE_MODE
}

/** Active site mode, from VITE_SITE_MODE (defaults to 'coming-soon'). */
export const siteMode: SiteMode = resolveSiteMode(import.meta.env.VITE_SITE_MODE)
