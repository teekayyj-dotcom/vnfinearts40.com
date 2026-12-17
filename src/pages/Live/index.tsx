import { useCallback, useRef } from 'react'
import { gsap, MOTION_OK, ScrollTrigger, useGSAP } from '@/animations/gsap'
import { CatalogBook, LocaleToggle } from '@/components'
import { exhibition } from '@/content/exhibition'
import { comingSoonUi as ui, coverUi } from '@/content/ui'
import { useLocale } from '@/i18n'
import { Cover } from './Cover'
import styles from './Live.module.css'

/**
 * Splits the title before "40" so phones can set it as
 * "Mỹ thuật Việt Nam" / "40 năm Đổi mới (1986-2026)" (same split in English).
 */
function splitTitle(title: string): [string, string] {
  const at = title.indexOf(' 40 ')
  return at === -1 ? [title, ''] : [title.slice(0, at), title.slice(at + 1)]
}

/** Seconds the page takes to glide down to the catalog from the cover's button. */
const GLIDE_DURATION = 1.6

export default function Live() {
  const { locale, setLocale } = useLocale()
  const [titleLead, titleRest] = splitTitle(exhibition.title[locale])

  const scope = useRef<HTMLDivElement>(null)
  const catalogRef = useRef<HTMLElement>(null)

  /** The transition's scroll trigger, so the cover's button can glide to its end. */
  const triggerRef = useRef<ScrollTrigger | null>(null)

  // ---- Cover → catalog, scrubbed by the scroll position. Both layers sit in a pinned stage
  // (Live.module.css), so every movement below comes from this one timeline:
  //   cover content  recedes: drifts up, shrinks a little and fades out
  //   cover backdrop pushes in, so the painting seems to come closer as the text leaves
  //   catalog        slides up over the cover; a veil over the book clears as it arrives
  // Only cheap, GPU-composited changes: translate, scale and opacity of flat layers. The 3D
  // book itself is never faded or scaled: opacity on an ancestor would flatten its 3D
  // scene and force the browser to re-render the whole book, blurred shadows and all, on
  // every frame. The veil above it, a plain colour layer, does the fading instead.
  // Every ease is an in-out (or ends while invisible), so nothing changes speed abruptly,
  // and `scrub: 1` lets the whole scene trail the scroll by a second, smoothing wheel steps.
  // Reduced motion: no stage and no timeline; the cover scrolls away normally.
  const { contextSafe } = useGSAP(
    () => {
      const mm = gsap.matchMedia()
      mm.add(MOTION_OK, () => {
        const q = gsap.utils.selector(scope)
        const catalog = catalogRef.current
        const vh = () => window.innerHeight

        const timeline = gsap
          .timeline({
            defaults: { ease: 'sine.inOut' },
            scrollTrigger: {
              trigger: scope.current,
              start: 'top top',
              end: 'bottom bottom',
              scrub: 1,
              invalidateOnRefresh: true,
            },
            // A transform, even an identity one, would make the book's fixed page viewer
            // position against the section instead of the screen: drop it once settled.
            onComplete: () => {
              gsap.set(catalog, { clearProps: 'transform' })
            },
          })
          // The cue's own element belongs to the cover's intro; fade what is inside it.
          .to(q('[data-cover="foot"] > span'), { opacity: 0, duration: 0.12 }, 0)
          .to(
            q('[data-scroll="cover-content"]'),
            // Ends at opacity 0, so the accelerating ease never shows a sudden stop.
            { y: () => -vh() * 0.1, scale: 0.9, opacity: 0, ease: 'power1.in', duration: 0.6 },
            0,
          )
          .to(q('[data-scroll="cover-backdrop"]'), { scale: 1.2, ease: 'none', duration: 1 }, 0)
          .fromTo(catalog, { yPercent: 100 }, { yPercent: 0, ease: 'power2.inOut', duration: 1 }, 0)
          .fromTo(
            q('[data-scroll="catalog-veil"]'),
            { autoAlpha: 1 },
            { autoAlpha: 0, duration: 0.75 },
            0.25,
          )
          .fromTo(
            q('[data-scroll="catalog-header"]'),
            { y: 16, opacity: 0 },
            { y: 0, opacity: 1, duration: 0.3 },
            0.7,
          )
        triggerRef.current = timeline.scrollTrigger ?? null

        // Fonts and images can change the page height after the first measure.
        void document.fonts.ready.then(() => ScrollTrigger.refresh())
        return () => {
          triggerRef.current = null
        }
      })
    },
    { scope },
  )

  const openCatalog = useCallback(() => {
    contextSafe(() => {
      const target = catalogRef.current
      if (!target) return
      const focusCatalog = () => target.focus({ preventScroll: true })
      const trigger = triggerRef.current
      if (!trigger) {
        target.scrollIntoView({ block: 'start' })
        focusCatalog()
        return
      }
      gsap.to(window, {
        scrollTo: { y: trigger.end, autoKill: true },
        duration: GLIDE_DURATION,
        ease: 'power2.inOut',
        onComplete: focusCatalog,
      })
    })()
  }, [contextSafe])

  return (
    <div ref={scope} className={styles.page}>
      <div className={styles.stage}>
        <Cover onOpenCatalog={openCatalog} />
        <section
          ref={catalogRef}
          id="catalog"
          className={styles.bookSection}
          aria-label={coverUi.catalogSection[locale]}
          tabIndex={-1}
        >
          <header className={styles.header} data-scroll="catalog-header">
            <div className={styles.titleGroup}>
              <h2 className={styles.title}>
                <span className={styles.titleLead}>{titleLead}</span> {titleRest}
              </h2>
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
          <div className={styles.veil} data-scroll="catalog-veil" aria-hidden="true" />
        </section>
      </div>
    </div>
  )
}
