import { lazy, Suspense } from 'react'
import { siteMode } from '@/config/site'
import { LocaleProvider } from '@/i18n'

const ComingSoon = lazy(() => import('@/pages/ComingSoon'))
const Live = lazy(() => import('@/pages/Live'))

function isBookPreviewRequested(): boolean {
  if (typeof window === 'undefined') return false
  const params = new URLSearchParams(window.location.search)
  return params.has('book') || params.get('mode') === 'live'
}

export default function App() {
  const showLive = siteMode === 'live' || isBookPreviewRequested()
  return (
    <LocaleProvider>
      <Suspense fallback={null}>{showLive ? <Live /> : <ComingSoon />}</Suspense>
    </LocaleProvider>
  )
}
