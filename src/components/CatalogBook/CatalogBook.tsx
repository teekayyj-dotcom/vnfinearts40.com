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
import { gsap } from '@/animations/gsap'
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
 * A single-page turn (phones) in two steps, so no heavy frame lands while it moves:
 * - prepare: the sheet is mounted at rest, exactly over the page it copies, so nothing
 *   visibly changes; the turn waits until every image in the book is decoded and one
 *   frame has been painted with the sheet in place.
 * - run: the sheet turns.
 */
type FlipPhase = 'prepare' | 'run'

/** A single-page turn (phones): the sheet that flies off, or in. */
interface FlipState {
  direction: FlipDirection
  frontSrc: string
  backSrc: string
}

/*
 * Spread mode (the printed book, after the reader in Pho-thai-v2): every leaf of the book is
 * in the DOM for good, one per turn: its front is a spread's right page, its back the next
 * spread's left page. Nothing is mounted, unmounted or re-sourced while pages turn. One
 * number, `turn` (spreads turned so far; its fraction is the leaf turning now), is tweened
 * by GSAP and written straight to the leaves' styles every frame, with no React render.
 * A new click retargets the tween from wherever the leaf is, so fast clicks never jump.
 */

/** Every leaf: front = right page of spread j, back = left page of spread j + 1. */
const LEAVES = CATALOG_SPREADS.slice(0, -1).map((spread, j) => ({
  front: spread.rightPage,
  back: CATALOG_SPREADS[j + 1]?.leftPage ?? spread.rightPage,
}))

/** Seconds for one turn, and its ease (slow lift, soft landing). */
const TURN_S = 0.9
const TURN_EASE = 'power1.inOut'

/**
 * Depths (px) inside the book stage. Base pages lie at 2px, the cast shadows sit just above
 * whatever page they fall on, the open cover's inside (page 1) is at 5px. Unturned leaves
 * stack on the right from 2.2px (the next page on top); turned ones on the left from 5.3px,
 * above the open cover (the last turned on top). The click layer is above them all.
 */
const LEAF_GAP_PX = 0.08
const RIGHT_STACK_PX = 2.2
const LEFT_STACK_PX = 5.3
const rightLeafZ = (j: number) => RIGHT_STACK_PX + (LEAVES.length - j) * LEAF_GAP_PX
const leftLeafZ = (j: number) => LEFT_STACK_PX + j * LEAF_GAP_PX

/** Leaves drawn around the open spread (the rest are buried under them). */
const LEAF_DRAW_RANGE = 2
/** Leaves that carry their pictures around the open spread (others are plain paper). */
const LEAF_IMAGE_RANGE = 4

/** Darkest the shade on a turning leaf, and the shadow it casts, get. */
const SHADE_MAX = 0.55
const CAST_MAX = 0.7

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** 0 → 1 → 0 over [0, width] of `t`, as a smooth bump. */
const bump = (t: number, width: number) =>
  t <= 0 || t >= width ? 0 : Math.sin((Math.PI * t) / width)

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

/** Longest a turn waits for images to decode before it moves anyway (slow network). */
const FLIP_SETTLE_MAX_MS = 300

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
  const castLeftRef = useRef<HTMLDivElement>(null)
  const castRightRef = useRef<HTMLDivElement>(null)
  /** Spread mode: the leaf elements, the drawn `turn`, where it is heading, and its tween. */
  const leafEls = useRef<(HTMLDivElement | null)[]>([])
  const navRef = useRef({ turn: 0 })
  const targetRef = useRef(0)
  const tweenRef = useRef<gsap.core.Tween | null>(null)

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

  /** Writes the spread-mode book for the current `turn`: leaves, their shading, cast shadows. */
  const drawSpread = useCallback(() => {
    const turn = navRef.current.turn
    const top = Math.floor(turn)
    leafEls.current.forEach((leaf, j) => {
      if (!leaf) return
      const drawn = j >= top - LEAF_DRAW_RANGE && j <= top + LEAF_DRAW_RANGE
      const visibility = drawn ? 'visible' : 'hidden'
      if (leaf.style.visibility !== visibility) leaf.style.visibility = visibility
      if (!drawn) return
      const t = clamp01(turn - j)
      const z = lerp(rightLeafZ(j), leftLeafZ(j), t)
      leaf.style.transform = `translate3d(0, 0, ${z.toFixed(3)}px) rotateY(${(-180 * t).toFixed(3)}deg)`
      // Each face darkens as it turns away from the light, most when upright.
      const shade = (Math.sin(Math.PI * t) * SHADE_MAX).toFixed(3)
      const faces = leaf.querySelectorAll<HTMLElement>('[data-shade]')
      faces.forEach((face) => {
        face.style.opacity = shade
      })
    })
    // The leaf turning now (if any) casts a shadow on the page it uncovers, early in the
    // turn, and on the page it is about to cover, late: a smooth bump on each side.
    const t = turn - top
    const castRight = castRightRef.current
    const castLeft = castLeftRef.current
    if (castRight) {
      castRight.style.opacity = (bump(t, 0.55) * CAST_MAX).toFixed(3)
      castRight.style.transform = `translate3d(0, 0, ${(rightLeafZ(top + 1) + LEAF_GAP_PX / 2).toFixed(3)}px)`
    }
    if (castLeft) {
      castLeft.style.opacity = (bump(1 - t, 0.55) * (t > 0 ? CAST_MAX : 0)).toFixed(3)
      castLeft.style.transform = `translate3d(0, 0, ${(leftLeafZ(top - 1) + LEAF_GAP_PX / 2).toFixed(3)}px)`
    }
  }, [])

  /** Tweens `turn` to spread `target`, from wherever the leaves are now. */
  const animateSpreadTo = useCallback(
    (target: number) => {
      const from = navRef.current.turn
      const inFlight = tweenRef.current?.isActive() ?? false
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      tweenRef.current?.kill()
      tweenRef.current = gsap.to(navRef.current, {
        turn: target,
        // Further to go (fast clicks) takes a little longer, never more than 1.6 turns' time.
        duration: reduceMotion ? 0 : TURN_S * Math.min(1.6, Math.max(0.6, Math.abs(target - from))),
        // Already moving: carry on at speed instead of easing in from a standstill again.
        ease: inFlight ? 'power1.out' : TURN_EASE,
        onUpdate: drawSpread,
        onComplete: () => {
          tweenRef.current = null
        },
      })
    },
    [drawSpread],
  )

  const turnSpread = useCallback(
    (direction: FlipDirection) => {
      if (!isOpen) return
      const target = targetRef.current + (direction === 'next' ? 1 : -1)
      if (target < 0 || target >= totalSpreads) return
      targetRef.current = target
      setPageIndex(target * 2)
      animateSpreadTo(target)
    },
    [isOpen, totalSpreads, animateSpreadTo],
  )

  // Any other change of spread (closing the book, the viewer, the slider, a layout switch)
  // puts the leaves there at once; then draw.
  useLayoutEffect(() => {
    if (singlePage) return
    if (targetRef.current !== spreadIndex) {
      tweenRef.current?.kill()
      tweenRef.current = null
      targetRef.current = spreadIndex
      navRef.current.turn = spreadIndex
    }
    drawSpread()
  }, [spreadIndex, singlePage, drawSpread])

  useEffect(() => () => void tweenRef.current?.kill(), [])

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

  const flipRunning = flipPhase !== 'prepare'

  // The prepare step (see FlipPhase): wait until every image in the book is decoded, then
  // for two frames, so the frame that shows the sheet in place has been painted.
  useEffect(() => {
    if (!flip || flipPhase !== 'prepare') return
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
          if (!cancelled) setFlipPhase('run')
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
  const lastSpread = CATALOG_SPREADS[totalSpreads - 1]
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
                {/* Under every turned leaf: page 1 (also on the inside of the open cover) */}
                {firstSpread && (
                  <div className={`${styles.pageBase} ${styles.pageLeft}`} aria-hidden="true">
                    <img src={firstSpread.leftPage} alt="" className={styles.pageImage} />
                  </div>
                )}
                {/* Click layer over the leaves (the pictures are on the leaves themselves) */}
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
                />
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
                {/* Under every unturned leaf: the last right-hand page */}
                {lastSpread && (
                  <div className={`${styles.pageBase} ${styles.pageRight}`} aria-hidden="true">
                    <img src={lastSpread.rightPage} alt="" className={styles.pageImage} />
                  </div>
                )}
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
                />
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
                className={`${styles.coverLeaf} ${isOpen ? styles.coverLeafOpen : ''}`}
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

              {/* Shadows a turning leaf casts on the pages beneath it (drawSpread) */}
              <div ref={castLeftRef} className={`${styles.flipCast} ${styles.flipCastLeft}`} />
              <div ref={castRightRef} className={`${styles.flipCast} ${styles.flipCastRight}`} />

              {/* Every leaf of the book, positioned and shaded by drawSpread */}
              {LEAVES.map((leaf, j) => {
                const withImages = Math.abs(j - spreadIndex) <= LEAF_IMAGE_RANGE
                return (
                  <div
                    key={leaf.front}
                    ref={(el) => {
                      leafEls.current[j] = el
                    }}
                    className={styles.flipLeaf}
                    aria-hidden="true"
                  >
                    <div className={`${styles.flipFace} ${styles.flipFaceFront}`}>
                      {withImages && (
                        <img
                          src={leaf.front}
                          alt=""
                          decoding="async"
                          className={styles.pageImage}
                        />
                      )}
                      <span data-shade="" className={styles.flipShade} />
                    </div>
                    <div className={`${styles.flipFace} ${styles.flipFaceBack}`}>
                      {withImages && (
                        <img src={leaf.back} alt="" decoding="async" className={styles.pageImage} />
                      )}
                      <span
                        data-shade=""
                        className={`${styles.flipShade} ${styles.flipShadeBack}`}
                      />
                    </div>
                  </div>
                )
              })}

              {/* The pictures are decorative leaves: say which pages are open instead. */}
              {isOpen && (
                <p className="visually-hidden" aria-live="polite">
                  {pageAlt(locale, currentSpread.leftNumber)} - {currentSpread.rightNumber}
                </p>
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
