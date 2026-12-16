import { CatalogBook, LocaleToggle } from '@/components'
import { exhibition } from '@/content/exhibition'
import { comingSoonUi as ui } from '@/content/ui'
import { useLocale } from '@/i18n'
import styles from './Live.module.css'

export default function Live() {
  const { locale, setLocale } = useLocale()

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.titleGroup}>
          <h1 className={styles.title}>{exhibition.title[locale]}</h1>
          <p className={styles.subtitle}>
            {exhibition.dates[locale]} · {exhibition.venue[locale]}
          </p>
        </div>
        <LocaleToggle
          locale={locale}
          onChange={setLocale}
          options={ui.localeToggle.options}
          groupLabel={ui.localeToggle.groupLabel[locale]}
        />
      </header>
      <main className={styles.main}>
        <CatalogBook />
      </main>
    </div>
  )
}
