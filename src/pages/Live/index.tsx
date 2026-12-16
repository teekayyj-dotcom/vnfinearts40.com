import { CatalogBook, LocaleToggle } from '@/components'
import { exhibition } from '@/content/exhibition'
import { comingSoonUi as ui } from '@/content/ui'
import { useLocale } from '@/i18n'
import styles from './Live.module.css'

/**
 * Splits the title before "40" so phones can set it as
 * "Mỹ thuật Việt Nam" / "40 năm Đổi mới (1986-2026)" (same split in English).
 */
function splitTitle(title: string): [string, string] {
  const at = title.indexOf(' 40 ')
  return at === -1 ? [title, ''] : [title.slice(0, at), title.slice(at + 1)]
}

export default function Live() {
  const { locale, setLocale } = useLocale()
  const [titleLead, titleRest] = splitTitle(exhibition.title[locale])

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.titleGroup}>
          <h1 className={styles.title}>
            <span className={styles.titleLead}>{titleLead}</span> {titleRest}
          </h1>
          <p className={styles.subtitle}>
            {exhibition.dates[locale]} | {exhibition.venue[locale]}
          </p>
        </div>
        <div className={styles.localeSlot}>
          <LocaleToggle
            locale={locale}
            onChange={setLocale}
            options={ui.localeToggle.options}
            groupLabel={ui.localeToggle.groupLabel[locale]}
          />
        </div>
      </header>
      <main className={styles.main}>
        <CatalogBook />
      </main>
    </div>
  )
}
