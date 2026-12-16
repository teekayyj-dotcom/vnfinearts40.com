import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type AnimationEvent,
  type CSSProperties,
  type TouchEvent,
} from 'react'
import { useLocale } from '@/i18n'
import { CATALOG_FRONT_COVER, CATALOG_PAGES, CATALOG_SPREADS } from './catalogData'
import styles from './CatalogBook.module.css'

type FlipDirection = 'next' | 'prev'

interface FlipState {
  direction: FlipDirection
  frontSrc: string
  backSrc: string
  /**
   * What the static pages under the turning leaf show while it moves (desktop only).
   * The side the leaf has not reached yet keeps its old page until the leaf lands.
   */
  underLeft?: string
  underRight?: string
}

const LABELS = {
  openHint: {
    vi: 'Nhấn để mở sách',
    en: 'Click to open catalog',
  },
  prev: {
    vi: 'Trang trước',
    en: 'Previous',
  },
  next: {
    vi: 'Trang sau',
    en: 'Next',
  },
  close: {
    vi: 'Đóng sách',
    en: 'Close book',
  },
  spreadOf: {
    vi: 'Trang đôi',
    en: 'Spread',
  },
  pageOf: {
    vi: 'Trang',
    en: 'Page',
  },
} as const

const MOBILE_BREAKPOINT_PX = 767

function useIsMobile(breakpointPx = MOBILE_BREAKPOINT_PX): boolean {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia(`(max-width: ${breakpointPx}px)`).matches
      : false,
  )

  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${breakpointPx}px)`)
    const onChange = (e: MediaQueryListEvent) => setIsMobile(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [breakpointPx])

  return isMobile
}

/**
 * Resolves once the images are decoded (or after maxWaitMs, so a slow network never
 * blocks a page turn). Starting the flip only then means the turning leaf has its
 * picture on the first frame instead of flashing blank while the page under it changes.
 */
function decodeImages(srcs: readonly string[], maxWaitMs = 400): Promise<void> {
  const decoded = Promise.all(
    srcs.map((src) => {
      const img = new Image()
      img.src = src
      return img.decode().catch(() => undefined)
    }),
  ).then(() => undefined)
  const timeout = new Promise<void>((resolve) => window.setTimeout(resolve, maxWaitMs))
  return Promise.race([decoded, timeout])
}

/** Widest page-stack edge, in px, drawn in the board margin beside the pages. */
const STACK_MAX_PX = 6

const FLIP_DURATION_MS = 700
/**
 * One easing for the whole turn (Web Animations applies it to the whole effect, not per
 * keyframe), so the leaf never slows to a stop while it is edge-on and invisible.
 */
const FLIP_EASING = 'cubic-bezier(0.3, 0.1, 0.25, 1)'

export function CatalogBook() {
  const { locale } = useLocale()
  const isMobile = useIsMobile()
  const [isOpen, setIsOpen] = useState(false)
  const [pageIndex, setPageIndex] = useState(0)
  const [flip, setFlip] = useState<FlipState | null>(null)
  const touchStartX = useRef<number | null>(null)
  /** True from the moment a turn is requested until its animation ends. */
  const turningRef = useRef(false)
  const leafRef = useRef<HTMLDivElement>(null)
  const frontShadeRef = useRef<HTMLSpanElement>(null)
  const backShadeRef = useRef<HTMLSpanElement>(null)
  const castLeftRef = useRef<HTMLDivElement>(null)
  const castRightRef = useRef<HTMLDivElement>(null)

  const totalPages = CATALOG_PAGES.length
  const totalSpreads = CATALOG_SPREADS.length
  const spreadIndex = Math.floor(pageIndex / 2)
  const currentSpread = CATALOG_SPREADS[spreadIndex]
  const currentPage = CATALOG_PAGES[pageIndex]

  // Preload adjacent pages so page turns are instantaneous
  useEffect(() => {
    const indices = [pageIndex - 2, pageIndex - 1, pageIndex, pageIndex + 1, pageIndex + 2].filter(
      (i) => i >= 0 && i < totalPages,
    )
    for (const i of indices) {
      const page = CATALOG_PAGES[i]
      if (!page) continue
      void decodeImages([page.src], 5000)
    }
  }, [pageIndex, totalPages])

  // The flip ends when its animation does, so the page swap lines up with the motion.
  const handleFlipEnd = useCallback((e: AnimationEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return
    turningRef.current = false
    setFlip(null)
  }, [])

  const handleOpenBook = useCallback(() => {
    if (isOpen) return
    setIsOpen(true)
  }, [isOpen])

  const handleCloseBook = useCallback(() => {
    if (!isOpen || flip) return
    setPageIndex(0)
    setIsOpen(false)
  }, [isOpen, flip])

  const turnDesktopSpread = useCallback(
    (direction: FlipDirection) => {
      if (!isOpen || turningRef.current) return
      const targetSpreadIndex = direction === 'next' ? spreadIndex + 1 : spreadIndex - 1
      if (targetSpreadIndex < 0 || targetSpreadIndex >= totalSpreads) return

      const nextSpread = CATALOG_SPREADS[targetSpreadIndex]
      if (!currentSpread || !nextSpread) return

      const isNext = direction === 'next'
      // Turning forward the leaf lands on the left, so the left keeps the old page;
      // turning back it lands on the right, so the right keeps the old page.
      const underLeft = isNext ? currentSpread.leftPage : nextSpread.leftPage
      const underRight = isNext ? nextSpread.rightPage : currentSpread.rightPage
      const next: FlipState = {
        direction,
        frontSrc: isNext ? currentSpread.rightPage : nextSpread.rightPage,
        backSrc: isNext ? nextSpread.leftPage : currentSpread.leftPage,
        underLeft,
        underRight,
      }
      turningRef.current = true
      void decodeImages([next.frontSrc, next.backSrc, underLeft, underRight]).then(() => {
        setFlip(next)
        setPageIndex(targetSpreadIndex * 2)
      })
    },
    [isOpen, spreadIndex, totalSpreads, currentSpread],
  )

  const turnMobilePage = useCallback(
    (direction: FlipDirection) => {
      if (!isOpen || turningRef.current) return
      const targetIndex = direction === 'next' ? pageIndex + 1 : pageIndex - 1
      if (targetIndex < 0 || targetIndex >= totalPages) return

      const nextPage = CATALOG_PAGES[targetIndex]
      if (!currentPage || !nextPage) return

      const next: FlipState = {
        direction,
        frontSrc: direction === 'next' ? currentPage.src : nextPage.src,
        backSrc: nextPage.src,
      }
      turningRef.current = true
      void decodeImages([currentPage.src, nextPage.src]).then(() => {
        setFlip(next)
        setPageIndex(targetIndex)
      })
    },
    [isOpen, pageIndex, totalPages, currentPage],
  )

  const turn = isMobile ? turnMobilePage : turnDesktopSpread

  // Desktop page turn. Keyframe offsets are fractions of the turn (0.5 = leaf upright),
  // so the shading on the leaf and the shadow it casts stay in step with its angle.
  useLayoutEffect(() => {
    if (!flip || isMobile) return
    const leaf = leafRef.current
    if (!leaf) return

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const timing: KeyframeAnimationOptions = {
      duration: reduceMotion ? 1 : FLIP_DURATION_MS,
      easing: FLIP_EASING,
      fill: 'forwards',
    }
    const isNext = flip.direction === 'next'
    const [fromDeg, toDeg] = isNext ? [0, -180] : [-180, 0]
    const leafAnim = leaf.animate(
      [
        { transform: `translate3d(0, 0, 5px) rotateY(${fromDeg}deg)` },
        { transform: `translate3d(0, 0, 5px) rotateY(${toDeg}deg)` },
      ],
      timing,
    )

    // Each face darkens as it turns away from the light, most when upright.
    const shade: Keyframe[] = [{ opacity: 0 }, { opacity: 0.55, offset: 0.5 }, { opacity: 0 }]
    // The page being uncovered carries the leaf's shadow early in the turn; the page
    // being covered picks it up late, just before the leaf lands on it.
    const castDeparting: Keyframe[] = [
      { opacity: 0 },
      { opacity: 0.7, offset: 0.1 },
      { opacity: 0, offset: 0.55 },
      { opacity: 0 },
    ]
    const castLanding: Keyframe[] = [
      { opacity: 0 },
      { opacity: 0, offset: 0.45 },
      { opacity: 0.7, offset: 0.92 },
      { opacity: 0 },
    ]
    const landing = isNext ? castLeftRef.current : castRightRef.current
    const departing = isNext ? castRightRef.current : castLeftRef.current
    const others = [
      frontShadeRef.current?.animate(shade, timing),
      backShadeRef.current?.animate(shade, timing),
      landing?.animate(castLanding, timing),
      departing?.animate(castDeparting, timing),
    ]

    let cancelled = false
    leafAnim.finished
      .then(() => {
        if (cancelled) return
        turningRef.current = false
        setFlip(null)
      })
      .catch(() => undefined)

    return () => {
      cancelled = true
      leafAnim.cancel()
      for (const anim of others) anim?.cancel()
    }
  }, [flip, isMobile])

  // Switching between the phone and desktop layouts unmounts the turning leaf before
  // its animation can finish, so drop any turn in progress when the layout changes.
  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT_PX}px)`)
    const onChange = () => {
      turningRef.current = false
      setFlip(null)
    }
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') turn('next')
      else if (e.key === 'ArrowLeft') turn('prev')
      else if (e.key === 'Escape') handleCloseBook()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, turn, handleCloseBook])

  const handleTouchStart = (e: TouchEvent) => {
    // Only a one-finger touch can be a swipe; two fingers are a pinch-zoom.
    touchStartX.current = e.touches.length === 1 ? (e.touches[0]?.clientX ?? null) : null
  }

  const handleTouchMove = (e: TouchEvent) => {
    if (e.touches.length > 1) touchStartX.current = null
  }

  const handleTouchEnd = (e: TouchEvent) => {
    if (touchStartX.current === null || !isOpen) return
    // While the page is pinch-zoomed, a horizontal drag pans the view; don't turn pages.
    if ((window.visualViewport?.scale ?? 1) > 1.01) {
      touchStartX.current = null
      return
    }
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current
    const delta = endX - touchStartX.current
    touchStartX.current = null
    if (Math.abs(delta) < 40) return
    if (delta < 0) turnMobilePage('next')
    else turnMobilePage('prev')
  }

  if (!currentSpread || !currentPage) return null

  const firstSpread = CATALOG_SPREADS[0]
  // The open cover's inside carries page 1, so it stays while page 1 is what the left
  // side shows, including during the turn away from (or back to) the first spread.
  const shownLeftPage = flip?.underLeft ?? currentSpread.leftPage
  const hideCoverLeaf = isOpen && shownLeftPage !== firstSpread?.leftPage
  const isAtStart = isMobile ? pageIndex === 0 : spreadIndex === 0
  const isAtEnd = isMobile ? pageIndex >= totalPages - 1 : spreadIndex >= totalSpreads - 1
  // Page-stack edges at each outer edge: the left grows and the right shrinks as the
  // reader moves through the book.
  const readFraction = totalSpreads > 1 ? spreadIndex / (totalSpreads - 1) : 0
  const stackLeftPx = isOpen ? Math.round(STACK_MAX_PX * readFraction) : 0
  const stackRightPx = STACK_MAX_PX - stackLeftPx

  return (
    <div className={styles.wrapper}>
      <div className={styles.scene}>
        {isMobile ? (
          <div
            className={`${styles.mobileStage} ${
              isOpen ? styles.mobileStageOpen : styles.mobileStageClosed
            }`}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
          >
            <div className={styles.mobileBookShadow} />
            {!isOpen ? (
              <div
                className={styles.mobileCover}
                onClick={handleOpenBook}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') handleOpenBook()
                }}
                aria-label={LABELS.openHint[locale]}
              >
                <img
                  src={CATALOG_FRONT_COVER}
                  alt="Mỹ thuật Việt Nam 40 năm Đổi mới"
                  className={styles.pageImage}
                />
              </div>
            ) : (
              <div className={styles.mobilePageFrame}>
                <div
                  className={`${styles.mobilePageSheet} ${
                    // Odd pages sit left of the spine in the printed spread.
                    currentPage.number % 2 === 1 ? styles.spineRight : styles.spineLeft
                  }`}
                >
                  <img
                    src={currentPage.src}
                    alt={`Page ${currentPage.number}`}
                    className={styles.pageImage}
                  />
                  <button
                    type="button"
                    className={styles.mobileTapZoneLeft}
                    onClick={() => turnMobilePage('prev')}
                    disabled={isAtStart}
                    aria-label={LABELS.prev[locale]}
                  />
                  <button
                    type="button"
                    className={styles.mobileTapZoneRight}
                    onClick={() => turnMobilePage('next')}
                    disabled={isAtEnd}
                    aria-label={LABELS.next[locale]}
                  />
                </div>
                {flip && (
                  <div
                    className={`${styles.mobileFlipSheet} ${
                      flip.direction === 'next' ? styles.mobileFlipNext : styles.mobileFlipPrev
                    }`}
                    onAnimationEnd={handleFlipEnd}
                  >
                    <img src={flip.frontSrc} alt="" className={styles.pageImage} />
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div
            className={`${styles.bookStage} ${
              isOpen ? styles.bookStageOpen : styles.bookStageClosed
            }`}
            style={
              {
                '--stack-left': `${stackLeftPx}px`,
                '--stack-right': `${stackRightPx}px`,
              } as CSSProperties
            }
          >
            <div className={styles.bookShadow} />

            {/* Left half: inside of the front cover once the book is open */}
            <div className={styles.leftSide}>
              <div className={styles.boardLeft} />
              <div className={styles.stackEdgeLeft} />
              <div
                className={`${styles.page} ${styles.pageLeft}`}
                onClick={() => turnDesktopSpread('prev')}
                role="button"
                tabIndex={isOpen ? 0 : -1}
                aria-disabled={isAtStart}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') turnDesktopSpread('prev')
                }}
                aria-label={LABELS.prev[locale]}
              >
                <img
                  src={shownLeftPage}
                  alt={`Page ${currentSpread.leftNumber}`}
                  className={styles.pageImage}
                />
              </div>
            </div>

            {/* Right half: back cover and page block; the whole book when closed */}
            <div className={styles.rightSide}>
              <div className={styles.boardRight} />
              <div className={styles.stackEdgeRight} />
              {/* Page-block faces that give the closed book its thickness */}
              <div className={styles.foreEdge} />
              <div className={styles.bottomEdge} />
              <div
                className={`${styles.page} ${styles.pageRight}`}
                onClick={() => (isOpen ? turnDesktopSpread('next') : handleOpenBook())}
                role="button"
                tabIndex={isOpen ? 0 : -1}
                aria-disabled={isOpen && isAtEnd}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    if (isOpen) turnDesktopSpread('next')
                    else handleOpenBook()
                  }
                }}
                aria-label={isOpen ? LABELS.next[locale] : LABELS.openHint[locale]}
              >
                <img
                  src={flip?.underRight ?? currentSpread.rightPage}
                  alt={`Page ${currentSpread.rightNumber}`}
                  className={styles.pageImage}
                />
              </div>
            </div>

            {/* Front cover: swings from the right half over to the left */}
            <div
              className={`${styles.coverLeaf} ${isOpen ? styles.coverLeafOpen : ''} ${
                hideCoverLeaf ? styles.coverLeafHidden : ''
              }`}
              onClick={handleOpenBook}
              role={isOpen ? undefined : 'button'}
              tabIndex={isOpen ? -1 : 0}
              onKeyDown={(e) => {
                if (!isOpen && (e.key === 'Enter' || e.key === ' ')) handleOpenBook()
              }}
              aria-label={isOpen ? undefined : LABELS.openHint[locale]}
            >
              <div className={styles.coverFrontFace}>
                <img
                  src={CATALOG_FRONT_COVER}
                  alt="Mỹ thuật Việt Nam 40 năm Đổi mới"
                  className={styles.pageImage}
                />
              </div>
              <div className={styles.coverInsideBoard} />
              {firstSpread && (
                <div className={styles.coverBackFace}>
                  <img
                    src={firstSpread.leftPage}
                    alt={`Page ${firstSpread.leftNumber}`}
                    className={styles.pageImage}
                  />
                </div>
              )}
            </div>

            {/* Animated 3D page-turn leaf, driven by the Web Animations effect above */}
            {flip && (
              <>
                <div ref={castLeftRef} className={`${styles.flipCast} ${styles.flipCastLeft}`} />
                <div ref={castRightRef} className={`${styles.flipCast} ${styles.flipCastRight}`} />
                <div
                  ref={leafRef}
                  className={styles.flipLeaf}
                  style={{
                    transform: `translate3d(0, 0, 5px) rotateY(${
                      flip.direction === 'next' ? 0 : -180
                    }deg)`,
                  }}
                >
                  <div className={`${styles.flipFace} ${styles.flipFaceFront}`}>
                    <img src={flip.frontSrc} alt="" className={styles.pageImage} />
                    <span ref={frontShadeRef} className={styles.flipShade} />
                  </div>
                  <div className={`${styles.flipFace} ${styles.flipFaceBack}`}>
                    <img src={flip.backSrc} alt="" className={styles.pageImage} />
                    <span
                      ref={backShadeRef}
                      className={`${styles.flipShade} ${styles.flipShadeBack}`}
                    />
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      <div className={styles.footer}>
        {/* Hint sits outside the tilted book so it reads level and is never clipped. */}
        <p
          className={`${styles.openHint} ${isOpen ? '' : styles.openHintVisible}`}
          aria-hidden="true"
        >
          {LABELS.openHint[locale]}
        </p>
        <div className={`${styles.controls} ${isOpen ? styles.controlsVisible : ''}`}>
          <button
            type="button"
            className={styles.controlBtn}
            onClick={() => turn('prev')}
            disabled={!isOpen || isAtStart || flip !== null}
          >
            ← {LABELS.prev[locale]}
          </button>
          <span className={styles.pageCounter}>
            {isMobile
              ? `${LABELS.pageOf[locale]} ${currentPage.number} / ${totalPages}`
              : `${LABELS.spreadOf[locale]} ${currentSpread.index} / ${totalSpreads}`}
          </span>
          <button
            type="button"
            className={styles.controlBtn}
            onClick={() => turn('next')}
            disabled={!isOpen || isAtEnd || flip !== null}
          >
            {LABELS.next[locale]} →
          </button>
          <button
            type="button"
            className={styles.controlBtn}
            onClick={handleCloseBook}
            disabled={!isOpen || flip !== null}
          >
            {LABELS.close[locale]}
          </button>
        </div>
      </div>
    </div>
  )
}
