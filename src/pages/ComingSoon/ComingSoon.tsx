import { useCallback, useRef, useState } from 'react'
import { gsap, motion, MOTION_OK, useGSAP } from '@/animations/gsap'
import backdropSrc from '@/assets/artworks/vung-cao-backdrop.webp'
import { Countdown, LocaleToggle } from '@/components'
import { exhibition, type Locale } from '@/content/exhibition'
import { comingSoonUi as ui, type CountdownUnit } from '@/content/ui'
import { useCountdown, type CountdownState } from '@/hooks/useCountdown'
import { useIdle } from '@/hooks/useIdle'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { useWebGLAvailable } from '@/hooks/useWebGLAvailable'
import { formatDate, isoDate, plural, useLocale } from '@/i18n'
import type { SceneIntro } from '@/three/scenes/ComingSoonScene'
import { AtmosphereBackdrop } from './AtmosphereBackdrop'
import styles from './ComingSoon.module.css'
import { KeyVisual, type SceneStatus } from './KeyVisual'

const UNITS: readonly CountdownUnit[] = ['days', 'hours', 'minutes', 'seconds']
const otherLocale = (locale: Locale): Locale => (locale === 'vi' ? 'en' : 'vi')

/** One sentence for screen readers, at minute precision so the live region speaks at most once a minute. */
function describeCountdown(countdown: CountdownState, locale: Locale): string {
  const { days, hours, minutes } = countdown
  const units = ui.countdown.units
  const parts = [
    `${days} ${plural(days, locale, units.days[locale])}`,
    `${hours} ${plural(hours, locale, units.hours[locale])}`,
    `${minutes} ${plural(minutes, locale, units.minutes[locale])}`,
  ]
  return `${ui.countdown.openingIn[locale]} ${parts.join(', ')}`
}

// "Mỹ thuật Việt Nam: 40 năm Đổi mới (1986-2026)" → lead / main / years, as in the key visual.
const TITLE_PATTERN = /^(.+?:)\s+(.+?)\s+(\(\d{4}-\d{4}\))$/

/** Sets the title on deliberate lines; the text content (and accessible name) is unchanged. */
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

/** "21/12/2026 - 03/01/2027", with each end in its own <time>. */
function DateRange({ locale }: { locale: Locale }) {
  const text = exhibition.dates[locale]
  const [start, end] = text.split(' - ')
  if (!start || !end) return <time dateTime={isoDate(exhibition.openingDate)}>{text}</time>
  return (
    <>
      <time dateTime={isoDate(exhibition.openingDate)}>{start}</time>
      {' - '}
      <time dateTime={isoDate(exhibition.closingDate)}>{end}</time>
    </>
  )
}

export default function ComingSoon() {
  const { locale, setLocale } = useLocale()
  const secondary = otherLocale(locale)
  const countdown = useCountdown(exhibition.openingDate, exhibition.closingDate)

  const reducedMotion = usePrefersReducedMotion()
  const webglAvailable = useWebGLAvailable()
  const idle = useIdle()
  const [sceneStatus, setSceneStatus] = useState<SceneStatus>('loading')
  const sceneEnabled = !reducedMotion && webglAvailable && idle

  const scope = useRef<HTMLDivElement>(null)
  // The "40" has no entrance effect: the scene starts fully revealed (no light sweep).
  const intro = useRef<SceneIntro>({ reveal: 1 })
  const introTimeline = useRef<gsap.core.Timeline | null>(null)
  const previousLocale = useRef<Locale>(locale)

  // ---- Intro: one timeline, ~2.3 s. The "40" is static from the first paint; only the toggle and
  // text animate in. Reduced motion: nothing moves, the end state is shown.
  const { contextSafe } = useGSAP(
    () => {
      const mm = gsap.matchMedia()
      mm.add(MOTION_OK, () => {
        const q = gsap.utils.selector(scope)
        const tl = gsap.timeline({ defaults: { ease: motion.ease.out } })
        tl.from(q('[data-intro="toggle"]'), { autoAlpha: 0, duration: motion.duration.slow }, 0.2)
          .from(q('[data-intro="text"]'), { autoAlpha: 0, y: 22, duration: 1, stagger: 0.11 }, 0.55)
          .from(q('[data-intro="countdown"]'), { autoAlpha: 0, y: 12, duration: 0.9 }, '>-0.35')
        introTimeline.current = tl
        return () => {
          introTimeline.current = null
        }
      })
    },
    { scope },
  )

  // ---- Locale switch: a short crossfade of the text, never the full intro.
  useGSAP(
    () => {
      if (previousLocale.current === locale) return
      previousLocale.current = locale
      const mm = gsap.matchMedia()
      mm.add(MOTION_OK, () => {
        introTimeline.current?.progress(1)
        gsap.fromTo(
          gsap.utils.selector(scope)('[data-locale-fade]'),
          { autoAlpha: 0.15 },
          { autoAlpha: 1, duration: 0.5, stagger: 0.03, ease: motion.ease.out, overwrite: true },
        )
      })
    },
    { scope, dependencies: [locale] },
  )

  // ---- WebGL layer: the canvas renders the "40" pixel-identical to the <img> underneath, so this
  // crossfade is invisible on the "40" itself; it only lets the gold dust drift in softly.
  const handleSceneReady = useCallback(() => {
    contextSafe(() => {
      const layer = scope.current?.querySelector('[data-scene-layer]')
      if (!layer) return setSceneStatus('shown')
      gsap.to(layer, {
        autoAlpha: 1,
        duration: 0.6,
        ease: 'none',
        onComplete: () => setSceneStatus('shown'),
      })
    })()
  }, [contextSafe])

  const handleSceneError = useCallback(() => setSceneStatus('failed'), [])

  const status =
    countdown.phase === 'upcoming'
      ? exhibition.statusLabel[locale]
      : countdown.phase === 'open'
        ? ui.status.open[locale]
        : ui.status.closed[locale]

  const unitLabels = Object.fromEntries(
    UNITS.map((unit) => [unit, ui.countdown.units[unit][locale].other]),
  ) as Record<CountdownUnit, string>

  return (
    <div ref={scope} className={styles.page}>
      <AtmosphereBackdrop src={backdropSrc} enabled={idle} />

      <header className={styles.header}>
        <div className={styles.toggle} data-intro="toggle">
          <LocaleToggle
            locale={locale}
            onChange={setLocale}
            options={ui.localeToggle.options}
            groupLabel={ui.localeToggle.groupLabel[locale]}
          />
        </div>
      </header>

      <main className={styles.main}>
        <KeyVisual
          alt={ui.keyVisualAlt[locale]}
          sceneEnabled={sceneEnabled}
          sceneStatus={sceneEnabled ? sceneStatus : 'off'}
          intro={intro}
          onSceneReady={handleSceneReady}
          onSceneError={handleSceneError}
        />

        <div className={styles.text}>
          <p className={styles.status} data-intro="text" data-locale-fade>
            {status}
          </p>
          <h1 className={styles.title} data-intro="text" data-locale-fade>
            <TitleLines text={exhibition.title[locale]} />
          </h1>
          <p className={styles.titleAlt} lang={secondary} data-intro="text" data-locale-fade>
            {exhibition.title[secondary]}
          </p>
          <span className={styles.rule} data-intro="text" aria-hidden="true" />
          <p className={styles.dates} data-intro="text" data-locale-fade>
            <DateRange locale={locale} />
          </p>
          <p className={styles.venue} data-intro="text" data-locale-fade>
            {exhibition.venue[locale]}
          </p>
          <p className={styles.intro} data-intro="text" data-locale-fade>
            {exhibition.intro[locale]}
          </p>

          <div className={styles.countdownSlot} data-intro="countdown" data-locale-fade>
            {countdown.phase === 'upcoming' && (
              <Countdown
                parts={countdown}
                heading={ui.countdown.openingIn[locale]}
                unitLabels={unitLabels}
                announcement={describeCountdown(countdown, locale)}
              />
            )}
            {countdown.phase === 'open' && (
              <p className={styles.phaseNote}>
                {ui.openUntil[locale]}{' '}
                <time dateTime={isoDate(exhibition.closingDate)}>
                  {formatDate(exhibition.closingDate, locale)}
                </time>
              </p>
            )}
            {countdown.phase === 'closed' && (
              <p className={styles.phaseNote}>{ui.closedNote[locale]}</p>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
