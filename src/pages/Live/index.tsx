// Placeholder for the full exhibition site (VITE_SITE_MODE=live).
import { exhibition } from '@/content/exhibition'
import { useLocale } from '@/i18n'

export default function Live() {
  const { locale } = useLocale()
  return (
    <main>
      <h1>{exhibition.title[locale]}</h1>
      <p>{exhibition.dates[locale]}</p>
      <p>{exhibition.venue[locale]}</p>
    </main>
  )
}
