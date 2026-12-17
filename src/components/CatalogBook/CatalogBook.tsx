import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type AnimationEvent,
  type CSSProperties,
  type ReactNode,
  type TouchEvent,
} from 'react'
import { useLocale } from '@/i18n'
import {
  CATALOG_FRONT_COVER,
  CATALOG_PAGES,
  CATALOG_SPREADS,
  SINGLE_PAGE_START_INDEX,
  SINGLE_PAGES,
} from './catalogData'
import { decodeImages } from './decodeImages'
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  ExitFullscreenIcon,
  FullscreenIcon,
  ZoomInIcon,
} from './icons'
import { LABELS, pageAlt } from './labels'
import { PageViewer } from './PageViewer'
import styles from './CatalogBook.module.css'

type FlipDirection = 'next' | 'prev'

/**
 * A turn in three steps, so no heavy frame ever lands while something is moving:
 * - prepare: the leaf (sheet on phones) is mounted at rest, exactly over the page it
 *   copies, so nothing visibly changes; the turn waits until every image in the book is
 *   decoded and one frame has been painted with the leaf in place.
 * - run: the leaf turns.
 * - land (spreads): the leaf lies on its new side while the page under it switches to the
 *   same picture; it is removed only once that page has painted.
 */
type FlipPhase = 'prepare' | 'run' | 'land'

interface FlipState {
  direction: FlipDirection
  frontSrc: string
  backSrc: string
  /**
   * What the static pages under the turning leaf show while it moves (spread mode).
   * The side the leaf has not reached yet keeps its old page until the leaf lands.
   */
  underLeft?: string
  underRight?: string
}

/**
 * One page at a time on phones and on portrait tablets, where a two-page spread
 * would be too small to look at; spreads everywhere else.
 */
const SINGLE_PAGE_QUERY = '(max-width: 767px), (max-width: 1024px) and (orientation: portrait)'

function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches)

  useEffect(() => {
    const mq = window.matchMedia(query)
    const onChange = (e: MediaQueryListEvent) => setMatches(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [query])

  return matches
}

/** Widest page-stack edge, in px, drawn in the board margin beside the pages. */
const STACK_MAX_PX = 6

/**
 * The controls bar under the book (slider, zoom, full screen, close) is hidden for
 * now so the book can take the whole height. Set to true to bring it back; the
 * arrows, page clicks, keys and swipe still turn pages, and Esc closes the book.
 */
const SHOW_TOOLBAR = false

const FLIP_DURATION_MS = 700
/** Longest a turn waits for images to decode before it moves anyway (slow network). */
const FLIP_SETTLE_MAX_MS = 300
/**
 * One easing for the whole turn (Web Animations applies it to the whole effect, not per
 * keyframe), so the leaf never slows to a stop while it is edge-on and invisible.
 */
const FLIP_EASING = 'cubic-bezier(0.3, 0.1, 0.25, 1)'

interface IconButtonProps {
  label: string
  onClick: () => void
  disabled?: boolean
  className?: string
  tabIndex?: number
  children: ReactNode
}

function IconButton({ label, onClick, disabled, className, tabIndex, children }: IconButtonProps) {
  return (
    <button
      type="button"
      className={`${styles.iconBtn} ${className ?? ''}`}
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      tabIndex={tabIndex}
    >
      {children}
    </button>
  )
}

export function CatalogBook() {
  const { locale } = useLocale()
  const singlePage = useMediaQuery(SINGLE_PAGE_QUERY)
  const [isOpen, setIsOpen] = useState(false)
  /** Index into CATALOG_PAGES. In spread mode always even (the spread's left page). */
  const [pageIndex, setPageIndex] = useState(0)
  const [flip, setFlip] = useState<FlipState | null>(null)
  const [flipPhase, setFlipPhase] = useState<FlipPhase>('prepare')
  /** Index into CATALOG_PAGES of the page open in the viewer, or null when closed. */
  const [viewerPage, setViewerPage] = useState<number | null>(null)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [canFullscreen] = useState(() => document.fullscreenEnabled)
  const [showSwipeHint, setShowSwipeHint] = useState(false)
  const swipeHintShown = useRef(false)
  const wrapperRef = useRef<HTMLDivElement>(null)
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
  /** Single-page mode skips page 1 (see SINGLE_PAGES). */
  const singleIndex = Math.max(pageIndex, SINGLE_PAGE_START_INDEX)
  const currentPage = CATALOG_PAGES[singleIndex]

  // Preload the pages around the current one so turns and the viewer start at once.
  useEffect(() => {
    for (let i = pageIndex - 2; i <= pageIndex + 3; i++) {
      const page = CATALOG_PAGES[i]
      if (page) void decodeImages([page.src], 5000)
    }
  }, [pageIndex])

  // The flip ends when its animation does, so the page swap lines up with the motion.
  const handleFlipEnd = useCallback((e: AnimationEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return
    turningRef.current = false
    setFlip(null)
  }, [])

  const handleOpenBook = useCallback(() => {
    if (isOpen) return
    setPageIndex(0)
    setIsOpen(true)
    if (singlePage && !swipeHintShown.current) {
      swipeHintShown.current = true
      setShowSwipeHint(true)
    }
  }, [isOpen, singlePage])

  const handleCloseBook = useCallback(() => {
    if (!isOpen || turningRef.current) return
    setPageIndex(0)
    setIsOpen(false)
  }, [isOpen])

  /** Jumps without a page-turn animation (slider). */
  const jumpTo = useCallback((index: number) => {
    if (turningRef.current) return
    setPageIndex(index)
  }, [])

  const turnSpread = useCallback(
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
        setFlipPhase('prepare')
        setFlip(next)
        setPageIndex(targetSpreadIndex * 2)
      })
    },
    [isOpen, spreadIndex, totalSpreads, currentSpread],
  )

  const turnSinglePage = useCallback(
    (direction: FlipDirection) => {
      if (!isOpen || turningRef.current) return
      const targetIndex = direction === 'next' ? singleIndex + 1 : singleIndex - 1
      if (targetIndex < SINGLE_PAGE_START_INDEX || targetIndex >= totalPages) return

      const nextPage = CATALOG_PAGES[targetIndex]
      if (!currentPage || !nextPage) return

      const next: FlipState = {
        direction,
        frontSrc: direction === 'next' ? currentPage.src : nextPage.src,
        backSrc: nextPage.src,
      }
      turningRef.current = true
      void decodeImages([currentPage.src, nextPage.src]).then(() => {
        setFlipPhase('prepare')
        setFlip(next)
        setPageIndex(targetIndex)
      })
    },
    [isOpen, singleIndex, totalPages, currentPage],
  )

  const turn = singlePage ? turnSinglePage : turnSpread
  const isAtStart = singlePage ? singleIndex <= SINGLE_PAGE_START_INDEX : spreadIndex === 0
  const isAtEnd = singlePage ? singleIndex >= totalPages - 1 : spreadIndex >= totalSpreads - 1

  /** Back from the first page closes the book, as it would in the hand. */
  const goPrev = useCallback(() => {
    if (isAtStart) handleCloseBook()
    else turn('prev')
  }, [isAtStart, handleCloseBook, turn])

  /** Forward from the last page closes the book, back on its front cover. */
  const goNext = useCallback(() => {
    if (isAtEnd) handleCloseBook()
    else turn('next')
  }, [isAtEnd, handleCloseBook, turn])

  const openViewer = useCallback((index: number) => {
    setViewerPage(Math.max(index, SINGLE_PAGE_START_INDEX))
  }, [])

  /** Leaves the book open where the reader stopped in the viewer. */
  const closeViewer = useCallback(
    (viewerIndex: number) => {
      const index = viewerIndex + SINGLE_PAGE_START_INDEX
      setViewerPage(null)
      setPageIndex(singlePage ? index : index - (index % 2))
    },
    [singlePage],
  )

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void wrapperRef.current?.requestFullscreen()
  }, [])

  useEffect(() => {
    const onChange = () => setIsFullscreen(document.fullscreenElement !== null)
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  // Spread-mode page turn. Keyframe offsets are fractions of the turn (0.5 = leaf
  // upright), so the shading on the leaf and the shadow it casts stay in step with it.
  const flipRunning = flipPhase !== 'prepare'
  useLayoutEffect(() => {
    if (!flip || singlePage || !flipRunning) return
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
        if (!cancelled) setFlipPhase('land')
      })
      .catch(() => undefined)

    return () => {
      cancelled = true
      leafAnim.cancel()
      for (const anim of others) anim?.cancel()
    }
  }, [flip, singlePage, flipRunning])

  // The prepare and land steps (see FlipPhase): wait until every image in the book is
  // decoded, then for two frames, so the frame that shows the change has been painted.
  useEffect(() => {
    if (!flip || flipPhase === 'run') return
    const root = wrapperRef.current
    if (!root) return
    let cancelled = false
    let frame = 0
    const decoded = Promise.all(
      Array.from(root.querySelectorAll('img'), (img) => img.decode().catch(() => undefined)),
    )
    const timeout = new Promise((resolve) => window.setTimeout(resolve, FLIP_SETTLE_MAX_MS))
    void Promise.race([decoded, timeout]).then(() => {
      if (cancelled) return
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          if (cancelled) return
          if (flipPhase === 'prepare') {
            setFlipPhase('run')
          } else {
            turningRef.current = false
            setFlip(null)
          }
        })
      })
    })
    return () => {
      cancelled = true
      cancelAnimationFrame(frame)
    }
  }, [flip, flipPhase])

  // Switching between the single-page and spread layouts unmounts the turning leaf
  // before its animation can finish, so drop any turn in progress when it changes.
  useEffect(() => {
    const mq = window.matchMedia(SINGLE_PAGE_QUERY)
    const onChange = () => {
      turningRef.current = false
      setFlip(null)
    }
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  // Arrow keys turn pages; Escape closes the book. The viewer has its own keys.
  useEffect(() => {
    if (!isOpen || viewerPage !== null) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return
      if (e.key === 'ArrowRight') goNext()
      else if (e.key === 'ArrowLeft') turn('prev')
      else if (e.key === 'Escape') handleCloseBook()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, viewerPage, goNext, turn, handleCloseBook])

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
    if (delta < 0) goNext()
    else turnSinglePage('prev')
  }

  if (!currentSpread || !currentPage) return null

  const firstSpread = CATALOG_SPREADS[0]
  // The open cover's inside carries page 1, so it stays while page 1 is what the left
  // side shows, including during the turn away from (or back to) the first spread.
  // Once the leaf has landed, the pages under it already show the new spread.
  const underTurn = flip && flipPhase !== 'land' ? flip : null
  const shownLeftPage = underTurn?.underLeft ?? currentSpread.leftPage
  const shownRightPage = underTurn?.underRight ?? currentSpread.rightPage
  const hideCoverLeaf = isOpen && shownLeftPage !== firstSpread?.leftPage
  // Page-stack edges at each outer edge: the left grows and the right shrinks as the
  // reader moves through the book.
  const readFraction = totalSpreads > 1 ? spreadIndex / (totalSpreads - 1) : 0
  const stackLeftPx = isOpen ? Math.round(STACK_MAX_PX * readFraction) : 0
  const stackRightPx = STACK_MAX_PX - stackLeftPx
  const controlsTabIndex = isOpen ? 0 : -1
  const prevLabel = isAtStart ? LABELS.close[locale] : LABELS.prev[locale]
  const nextLabel = isAtEnd ? LABELS.close[locale] : LABELS.next[locale]
  const rightPage = CATALOG_PAGES[pageIndex + 1]
  // The viewer opens on the left page of a spread, or the right one on the title
  // spread, whose left half (page 1) the viewer leaves out.
  const viewerStart = singlePage ? singleIndex : Math.max(pageIndex, SINGLE_PAGE_START_INDEX)

  return (
    <div ref={wrapperRef} className={`${styles.wrapper} ${singlePage ? styles.wrapperSingle : ''}`}>
      <div className={styles.scene}>
        {singlePage ? (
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
                  alt={LABELS.coverAlt[locale]}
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
                    alt={pageAlt(locale, currentPage.number)}
                    className={styles.pageImage}
                  />
                  <button
                    type="button"
                    className={styles.mobileTapZoneLeft}
                    onClick={goPrev}
                    aria-label={prevLabel}
                  />
                  <button
                    type="button"
                    className={styles.mobileTapZoneCenter}
                    onClick={() => openViewer(singleIndex)}
                    aria-label={LABELS.zoomPage[locale]}
                  />
                  <button
                    type="button"
                    className={styles.mobileTapZoneRight}
                    onClick={goNext}
                    aria-label={nextLabel}
                  />
                </div>
                {flip && (
                  <div
                    className={`${styles.mobileFlipSheet} ${
                      flip.direction === 'next'
                        ? flipRunning
                          ? styles.mobileFlipNext
                          : styles.mobileFlipRestNext
                        : flipRunning
                          ? styles.mobileFlipPrev
                          : styles.mobileFlipRestPrev
                    }`}
                    onAnimationEnd={handleFlipEnd}
                  >
                    <img src={flip.frontSrc} alt="" className={styles.pageImage} />
                  </div>
                )}
                {showSwipeHint && (
                  <p
                    className={styles.swipeHint}
                    onAnimationEnd={() => setShowSwipeHint(false)}
                    aria-hidden="true"
                  >
                    {LABELS.swipeHint[locale]}
                  </p>
                )}
              </div>
            )}
          </div>
        ) : (
          <>
            <IconButton
              label={prevLabel}
              onClick={goPrev}
              tabIndex={controlsTabIndex}
              className={`${styles.navArrow} ${styles.navPrev} ${isOpen ? styles.navVisible : ''}`}
            >
              <ChevronLeftIcon size={24} />
            </IconButton>

            <div
              className={`${styles.bookStage} ${
                isOpen ? styles.bookStageOpen : styles.bookStageClosed
              }`}
              style={
                {
                  '--stack-max': `${STACK_MAX_PX}px`,
                  '--stack-left': stackLeftPx / STACK_MAX_PX,
                  '--stack-right': stackRightPx / STACK_MAX_PX,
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
                  onClick={() => turnSpread('prev')}
                  role="button"
                  tabIndex={controlsTabIndex}
                  aria-disabled={isAtStart}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') turnSpread('prev')
                  }}
                  aria-label={LABELS.prev[locale]}
                >
                  <img
                    src={shownLeftPage}
                    alt={pageAlt(locale, currentSpread.leftNumber)}
                    className={styles.pageImage}
                  />
                </div>
                {/* Page 1 (left of the title spread) is not in the viewer */}
                {spreadIndex > 0 && (
                  <IconButton
                    label={`${LABELS.zoomPage[locale]} ${currentSpread.leftNumber}`}
                    onClick={() => openViewer(pageIndex)}
                    tabIndex={controlsTabIndex}
                    className={`${styles.pageZoom} ${styles.pageZoomLeft}`}
                  >
                    <ZoomInIcon size={18} />
                  </IconButton>
                )}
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
                  onClick={() => (isOpen ? goNext() : handleOpenBook())}
                  role="button"
                  tabIndex={controlsTabIndex}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      if (isOpen) goNext()
                      else handleOpenBook()
                    }
                  }}
                  aria-label={isOpen ? nextLabel : LABELS.openHint[locale]}
                >
                  <img
                    src={shownRightPage}
                    alt={pageAlt(locale, currentSpread.rightNumber)}
                    className={styles.pageImage}
                  />
                </div>
                {rightPage && !rightPage.blank && (
                  <IconButton
                    label={`${LABELS.zoomPage[locale]} ${currentSpread.rightNumber}`}
                    onClick={() => openViewer(pageIndex + 1)}
                    tabIndex={controlsTabIndex}
                    className={`${styles.pageZoom} ${styles.pageZoomRight}`}
                  >
                    <ZoomInIcon size={18} />
                  </IconButton>
                )}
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
                    alt={LABELS.coverAlt[locale]}
                    className={styles.pageImage}
                  />
                </div>
                <div className={styles.coverInsideBoard} />
                {firstSpread && (
                  <div className={styles.coverBackFace}>
                    <img
                      src={firstSpread.leftPage}
                      alt={pageAlt(locale, firstSpread.leftNumber)}
                      className={styles.pageImage}
                    />
                  </div>
                )}
              </div>

              {/* Animated 3D page-turn leaf, driven by the Web Animations effect above */}
              {flip && (
                <>
                  <div ref={castLeftRef} className={`${styles.flipCast} ${styles.flipCastLeft}`} />
                  <div
                    ref={castRightRef}
                    className={`${styles.flipCast} ${styles.flipCastRight}`}
                  />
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

            <IconButton
              label={nextLabel}
              onClick={goNext}
              tabIndex={controlsTabIndex}
              className={`${styles.navArrow} ${styles.navNext} ${isOpen ? styles.navVisible : ''}`}
            >
              <ChevronRightIcon size={24} />
            </IconButton>
          </>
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
        {SHOW_TOOLBAR && (
          <div
            className={`${styles.toolbar} ${isOpen ? styles.toolbarVisible : ''}`}
            inert={!isOpen}
          >
            {singlePage ? (
              <>
                <IconButton label={prevLabel} onClick={goPrev}>
                  <ChevronLeftIcon />
                </IconButton>
                <p className={styles.counter} aria-live="polite">
                  <span className="visually-hidden">{LABELS.page[locale]} </span>
                  {singleIndex} / {SINGLE_PAGES.length}
                </p>
                <IconButton label={nextLabel} onClick={goNext}>
                  <ChevronRightIcon />
                </IconButton>
              </>
            ) : (
              <label className={styles.scrubber}>
                <span className={styles.counter} aria-live="polite">
                  <span className="visually-hidden">{LABELS.spread[locale]} </span>
                  {spreadIndex + 1} / {totalSpreads}
                </span>
                <input
                  type="range"
                  className={styles.slider}
                  min={1}
                  max={totalSpreads}
                  value={spreadIndex + 1}
                  onChange={(e) => jumpTo((Number(e.target.value) - 1) * 2)}
                  aria-label={LABELS.goToSpread[locale]}
                  style={
                    {
                      '--progress': `${(spreadIndex / (totalSpreads - 1)) * 100}%`,
                    } as CSSProperties
                  }
                />
              </label>
            )}
            <span className={styles.toolbarDivider} aria-hidden="true" />
            <IconButton label={LABELS.zoomPage[locale]} onClick={() => openViewer(viewerStart)}>
              <ZoomInIcon />
            </IconButton>
            {canFullscreen && (
              <IconButton
                label={isFullscreen ? LABELS.exitFullscreen[locale] : LABELS.fullscreen[locale]}
                onClick={toggleFullscreen}
              >
                {isFullscreen ? <ExitFullscreenIcon /> : <FullscreenIcon />}
              </IconButton>
            )}
            <IconButton label={LABELS.close[locale]} onClick={handleCloseBook}>
              <CloseIcon />
            </IconButton>
          </div>
        )}
      </div>

      {viewerPage !== null && (
        <PageViewer
          pages={SINGLE_PAGES}
          index={viewerPage - SINGLE_PAGE_START_INDEX}
          onIndexChange={(i) => setViewerPage(i + SINGLE_PAGE_START_INDEX)}
          onClose={closeViewer}
          locale={locale}
        />
      )}
    </div>
  )
}
