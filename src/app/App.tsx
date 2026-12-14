import { lazy, Suspense } from 'react'
import { siteMode } from '@/config/site'
import { LocaleProvider } from '@/i18n'

const ComingSoon = lazy(() => import('@/pages/ComingSoon'))
const Live = lazy(() => import('@/pages/Live'))

export default function App() {
  return (
    <LocaleProvider>
      <Suspense fallback={null}>{siteMode === 'coming-soon' ? <ComingSoon /> : <Live />}</Suspense>
    </LocaleProvider>
  )
}
