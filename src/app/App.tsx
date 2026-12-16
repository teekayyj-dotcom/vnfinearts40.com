import { lazy, Suspense } from 'react'
import { LocaleProvider } from '@/i18n'

/** Local dev only: `?book` shows the full site without restarting with VITE_SITE_MODE=live. */
function isLivePreviewRequested(): boolean {
  const params = new URLSearchParams(window.location.search)
  return params.has('book') || params.get('mode') === 'live'
}

// Both conditions are build-time constants in production, so the bundler drops the
// unused import() and a Coming Soon build ships none of the full site's code. The env
// value is compared here, at the import site, because a constant imported from
// config/site is not folded across modules (ADR 0007).
const Page =
  import.meta.env.VITE_SITE_MODE === 'live' || (import.meta.env.DEV && isLivePreviewRequested())
    ? lazy(() => import('@/pages/Live'))
    : lazy(() => import('@/pages/ComingSoon'))

export default function App() {
  return (
    <LocaleProvider>
      <Suspense fallback={null}>
        <Page />
      </Suspense>
    </LocaleProvider>
  )
}
