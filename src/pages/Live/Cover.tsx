import { useEffect, useRef, useState } from 'react'
import { gsap, motion, MOTION_OK, useGSAP } from '@/animations/gsap'
import backdropSrc from '@/assets/artworks/vung-cao-backdrop.webp'
import keyVisualPng from '@/assets/brand/key-visual-40.png'
import keyVisualWebp from '@/assets/brand/key-visual-40.webp'
import titlePng from '@/assets/brand/key-visual-title.png'
import titleWebp from '@/assets/brand/key-visual-title.webp'
import { LocaleToggle } from '@/components'
import { exhibition, type Locale } from '@/content/exhibition'
import { comingSoonUi, coverUi as ui } from '@/content/ui'
import { isoDate, useLocale } from '@/i18n'
import styles from './Cover.module.css'

// "Mỹ thuật Việt Nam 40 năm Đổi mới (1986-2026)" → lead / main / years, as in the key visual.
const TITLE_PATTERN = /^(.+?:?)\s+(40\s.+?)\s+(\(\d{4}-\d{4}\))$/

function TitleLines({ text }: { text: string }) {
  const [, lead, main, years] = TITLE_PATTERN.exec(text) ?? []
  if (!lead || !main || !years) return <>{text}</>
  return (
    <>
      <span className={styles.titleLine}>{lead}</span>{' '}
      <span className={styles.titleLine}>{main}</span>{' '}
      <span className={styles.titleYears}>{years}</span>
    </>
  )
}

function DateRange({ locale }: { locale: Locale }) {
  const text = exhibition.dates[locale]
  const [start, end] = text.split(' - ')
  if (!start || !end) return <time dateTime={isoDate(exhibition.openingDate)}>{text}</time>
  return (
    <>
      <time dateTime={isoDate(exhibition.openingDate)}>{start}</time>
      {' – '}
      <time dateTime={isoDate(exhibition.closingDate)}>{end}</time>
    </>
  )
}

// The painting is shrunk to a few pixels, then drawn up to a small canvas with smoothing
// (and a blur where the browser supports canvas filters), once. The browser stretches that
// canvas to the screen. Two soft upscales leave no blocky banding, and nothing needs a CSS
// blur filter, which would be recomputed on every frame while the cover moves.
const BACKDROP_SEED = { width: 16, height: 12 }
const BACKDROP_WIDTH = 96
const BACKDROP_HEIGHT = 68

/** "Vùng cao" as a dark, soft atmosphere; fades in once drawn, and stays plain if it fails. */
function Backdrop() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let cancelled = false
    const image = new Image()
    image.decoding = 'async'
    image.src = backdropSrc
    image
      .decode()
      .then(() => {
        const context = canvasRef.current?.getContext('2d')
        const seed = document.createElement('canvas')
        seed.width = BACKDROP_SEED.width
        seed.height = BACKDROP_SEED.height
        const seedContext = seed.getContext('2d')
        if (cancelled || !context || !seedContext) return
        seedContext.imageSmoothingQuality = 'high'
        seedContext.drawImage(image, 0, 0, seed.width, seed.height)
        context.imageSmoothingQuality = 'high'
        context.filter = 'blur(4px)'
        // Drawn past the edges so the blur does not fade them to transparent.
        context.drawImage(seed, -8, -8, BACKDROP_WIDTH + 16, BACKDROP_HEIGHT + 16)
        setReady(true)
      })
      .catch(() => {
        // Purely decorative.
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      width={BACKDROP_WIDTH}
      height={BACKDROP_HEIGHT}
      className={styles.backdropCanvas}
      data-ready={ready}
    />
  )
}

interface CoverProps {
  /** Scrolls the page down to the catalog (button and scroll cue). */
  onOpenCatalog: () => void
}

/**
 * The opening screen of the full site: the "40" key visual, the title and a way down to
 * the book. The scroll transition to the catalog is driven by the page (see Live), which
 * moves [data-scroll="cover-content"] and [data-scroll="cover-backdrop"].
 */
export function Cover({ onOpenCatalog }: CoverProps) {
  const { locale, setLocale } = useLocale()
  const scope = useRef<HTMLElement>(null)

  useGSAP(
    () => {
      const mm = gsap.matchMedia()
      mm.add(MOTION_OK, () => {
        const q = gsap.utils.selector(scope)
        gsap
          .timeline({ defaults: { ease: motion.ease.out } })
          .from(q('[data-cover="head"]'), { autoAlpha: 0, y: -10, duration: 1 }, 0.2)
          .from(q('[data-cover="visual"]'), { autoAlpha: 0, scale: 0.96, duration: 1.4 }, 0.3)
          .from(q('[data-cover="text"]'), { autoAlpha: 0, y: 18, stagger: 0.09, duration: 1 }, 0.6)
          .from(q('[data-cover="foot"]'), { autoAlpha: 0, duration: 1 }, '>-0.4')
      })
    },
    { scope },
  )

  return (
    <section ref={scope} className={styles.cover} aria-labelledby="cover-title">
      <div className={styles.backdrop} aria-hidden="true" data-scroll="cover-backdrop">
        <Backdrop />
      </div>

      <div className={styles.content} data-scroll="cover-content">
        <header className={styles.head} data-cover="head">
          <div className={styles.toggle}>
            <LocaleToggle
              locale={locale}
              onChange={setLocale}
              options={comingSoonUi.localeToggle.options}
              groupLabel={comingSoonUi.localeToggle.groupLabel[locale]}
            />
          </div>
        </header>

        <div className={styles.body}>
          <div className={styles.media} data-cover="visual">
            <picture>
              <source srcSet={keyVisualWebp} type="image/webp" />
              <img
                src={keyVisualPng}
                alt={comingSoonUi.keyVisualAlt[locale]}
                width={794}
                height={525}
                fetchPriority="high"
                className={styles.keyVisual}
              />
            </picture>
            <picture>
              <source srcSet={titleWebp} type="image/webp" />
              <img
                src={titlePng}
                alt=""
                aria-hidden="true"
                width={246}
                height={122}
                decoding="async"
                className={styles.keyVisualTitle}
              />
            </picture>
          </div>

          <div className={styles.text}>
            <p className={styles.eyebrow} data-cover="text">
              {ui.eyebrow[locale]}
            </p>
            <h1 id="cover-title" className={styles.title} data-cover="text">
              <TitleLines text={exhibition.title[locale]} />
            </h1>
            <span className={styles.rule} data-cover="text" aria-hidden="true" />
            <p className={styles.dates} data-cover="text">
              <DateRange locale={locale} />
            </p>
            <p className={styles.venue} data-cover="text">
              {exhibition.venue[locale]}
            </p>
            <dl className={styles.stats} data-cover="text">
              {ui.stats.map((stat) => (
                <div key={stat.value} className={styles.stat}>
                  <dt className={styles.statLabel}>{stat.label[locale]}</dt>
                  <dd className={styles.statValue}>{stat.value}</dd>
                </div>
              ))}
            </dl>
            <p className={styles.intro} data-cover="text">
              {exhibition.intro[locale]}
            </p>
            <button type="button" className={styles.cta} onClick={onOpenCatalog} data-cover="text">
              {ui.openCatalog[locale]}
              <svg viewBox="0 0 16 16" aria-hidden="true" className={styles.ctaIcon}>
                <path
                  d="M8 2v11M3 8.5l5 5 5-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.2"
                />
              </svg>
            </button>
          </div>
        </div>

        <button
          type="button"
          className={styles.scrollCue}
          onClick={onOpenCatalog}
          data-cover="foot"
          tabIndex={-1}
          aria-hidden="true"
        >
          <span>{ui.scrollHint[locale]}</span>
          <span className={styles.scrollLine} />
        </button>
      </div>
    </section>
  )
}
