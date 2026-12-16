import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from 'react'
import type { Locale } from '@/content/exhibition'
import type { CatalogPage } from './catalogData'
import { decodeImages } from './decodeImages'
import { ChevronLeftIcon, ChevronRightIcon, CloseIcon, ZoomInIcon, ZoomOutIcon } from './icons'
import { LABELS, pageAlt } from './labels'
import styles from './PageViewer.module.css'

interface PageViewerProps {
  pages: readonly CatalogPage[]
  /** Index into `pages` of the page shown. */
  index: number
  onIndexChange: (index: number) => void
  /** Called with the index of the page last shown. */
  onClose: (index: number) => void
  locale: Locale
}

interface View {
  scale: number
  x: number
  y: number
}

interface Point {
  x: number
  y: number
}

type Gesture =
  | { kind: 'pan'; start: Point; startView: View }
  | { kind: 'swipe'; start: Point }
  | { kind: 'pinch'; startDist: number; startMid: Point; startView: View }

const FIT_VIEW: View = { scale: 1, x: 0, y: 0 }
/** Stage centre, the anchor for button and keyboard zoom. */
const CENTER: Point = { x: 0, y: 0 }
/** Page images are 1100px; allow zooming to about twice that on screen. */
const MAX_DISPLAY_PX = 2200
const DOUBLE_TAP_ZOOM = 2.5
const DOUBLE_TAP_MS = 300
const SWIPE_MIN_PX = 60

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const midpoint = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })

/**
 * Full-screen reader for one page at a time, for text too small to read in the book.
 * Zoom with the wheel, pinch, double-click/double-tap or the buttons; drag to pan;
 * swipe, arrow keys or the side buttons change page; Escape closes.
 */
export function PageViewer({ pages, index, onIndexChange, onClose, locale }: PageViewerProps) {
  const stageRef = useRef<HTMLDivElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const pointers = useRef(new Map<number, Point>())
  const gesture = useRef<Gesture | null>(null)
  const lastTap = useRef<{ time: number; point: Point } | null>(null)
  const [stage, setStage] = useState({ width: 0, height: 0 })
  const [view, setView] = useState<View>(FIT_VIEW)
  const [dragging, setDragging] = useState(false)
  const [touchUi] = useState(() => window.matchMedia('(pointer: coarse)').matches)

  const page = pages[index]
  /** Side of the square page at scale 1: as large as the stage allows. */
  const fit = Math.min(stage.width, stage.height)
  const maxScale = fit > 0 ? clamp(MAX_DISPLAY_PX / fit, 2, 4) : 2
  const isFirst = index === 0
  const isLast = index === pages.length - 1

  // Keeps the page covering the stage once it is larger than it, and centred before.
  const clampView = useCallback(
    (v: View): View => {
      const scale = clamp(v.scale, 1, maxScale)
      const maxX = Math.max(0, (fit * scale - stage.width) / 2)
      const maxY = Math.max(0, (fit * scale - stage.height) / 2)
      return { scale, x: clamp(v.x, -maxX, maxX), y: clamp(v.y, -maxY, maxY) }
    },
    [fit, maxScale, stage.width, stage.height],
  )

  /** Zooms to `scale`, keeping the page point under `anchor` (stage-centre coords) fixed. */
  const zoomAt = useCallback(
    (from: View, scale: number, anchor: Point): View => {
      const s = clamp(scale, 1, maxScale)
      const k = s / from.scale
      return clampView({
        scale: s,
        x: anchor.x - (anchor.x - from.x) * k,
        y: anchor.y - (anchor.y - from.y) * k,
      })
    },
    [clampView, maxScale],
  )

  /** Pointer position relative to the stage centre. */
  const toStage = useCallback((clientX: number, clientY: number): Point => {
    const rect = stageRef.current?.getBoundingClientRect()
    if (!rect) return { x: 0, y: 0 }
    return { x: clientX - rect.left - rect.width / 2, y: clientY - rect.top - rect.height / 2 }
  }, [])

  const goTo = useCallback(
    (next: number) => {
      if (next < 0 || next >= pages.length) return
      setView(FIT_VIEW)
      onIndexChange(next)
    },
    [pages.length, onIndexChange],
  )

  const close = useCallback(() => onClose(index), [onClose, index])

  useLayoutEffect(() => {
    const el = stageRef.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return
      const { width, height } = entry.contentRect
      setStage({ width, height })
      setView(FIT_VIEW)
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // Modal behaviour: focus moves in, page behind stops scrolling, focus returns after.
  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null
    closeButtonRef.current?.focus()
    const root = document.documentElement
    const previousOverflow = root.style.overflow
    root.style.overflow = 'hidden'
    return () => {
      root.style.overflow = previousOverflow
      previouslyFocused?.focus()
    }
  }, [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
      else if (e.key === 'ArrowRight') goTo(index + 1)
      else if (e.key === 'ArrowLeft') goTo(index - 1)
      else if (e.key === '+' || e.key === '=') setView((v) => zoomAt(v, v.scale * 1.5, CENTER))
      else if (e.key === '-') setView((v) => zoomAt(v, v.scale / 1.5, CENTER))
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [close, goTo, index, zoomAt])

  // Warm up the neighbours so changing page shows them at once.
  useEffect(() => {
    const near = [pages[index - 1], pages[index + 1]].filter(Boolean) as CatalogPage[]
    void decodeImages(
      near.map((p) => p.src),
      5000,
    )
  }, [index, pages])

  const handleWheel = (e: ReactWheelEvent) => {
    const anchor = toStage(e.clientX, e.clientY)
    setView((v) => zoomAt(v, v.scale * Math.exp(-e.deltaY * 0.002), anchor))
  }

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    const p = toStage(e.clientX, e.clientY)
    pointers.current.set(e.pointerId, p)
    const pts = [...pointers.current.values()]
    if (pts.length === 1) {
      gesture.current =
        view.scale > 1 ? { kind: 'pan', start: p, startView: view } : { kind: 'swipe', start: p }
    } else if (pts.length === 2 && pts[0] && pts[1]) {
      gesture.current = {
        kind: 'pinch',
        startDist: distance(pts[0], pts[1]),
        startMid: midpoint(pts[0], pts[1]),
        startView: view,
      }
    }
    setDragging(true)
  }

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(e.pointerId)) return
    const p = toStage(e.clientX, e.clientY)
    pointers.current.set(e.pointerId, p)
    const g = gesture.current
    if (!g) return
    if (g.kind === 'pan') {
      setView(
        clampView({
          ...g.startView,
          x: g.startView.x + p.x - g.start.x,
          y: g.startView.y + p.y - g.start.y,
        }),
      )
    } else if (g.kind === 'swipe') {
      // Follow the finger sideways for feedback; snaps back or changes page on release.
      setView({ scale: 1, x: p.x - g.start.x, y: 0 })
    } else {
      const [a, b] = [...pointers.current.values()]
      if (!a || !b) return
      const mid = midpoint(a, b)
      const zoomed = zoomAt(
        g.startView,
        (g.startView.scale * distance(a, b)) / g.startDist,
        g.startMid,
      )
      setView(
        clampView({
          ...zoomed,
          x: zoomed.x + mid.x - g.startMid.x,
          y: zoomed.y + mid.y - g.startMid.y,
        }),
      )
    }
  }

  const handlePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const start = pointers.current.get(e.pointerId)
    if (!start) return
    const p = toStage(e.clientX, e.clientY)
    pointers.current.delete(e.pointerId)
    const g = gesture.current
    const remaining = [...pointers.current.values()]

    if (g?.kind === 'pinch') {
      // One finger left after a pinch carries on as a pan from where it is.
      const rest = remaining[0]
      gesture.current = rest ? { kind: 'pan', start: rest, startView: view } : null
      if (view.scale < 1.02) setView(FIT_VIEW)
      if (!rest) setDragging(false)
      return
    }

    gesture.current = null
    setDragging(false)

    if (g?.kind === 'swipe') {
      const dx = p.x - g.start.x
      const dy = p.y - g.start.y
      setView(FIT_VIEW)
      if (Math.abs(dx) > SWIPE_MIN_PX && Math.abs(dx) > Math.abs(dy)) {
        goTo(dx < 0 ? index + 1 : index - 1)
        return
      }
    }

    // A tap that did not move: a second one soon after zooms in there, or back out.
    const moved =
      g?.kind === 'swipe' ? distance(p, g.start) : g?.kind === 'pan' ? distance(p, g.start) : 0
    if (moved > 8) return
    const now = performance.now()
    const prev = lastTap.current
    if (prev && now - prev.time < DOUBLE_TAP_MS && distance(prev.point, p) < 30) {
      lastTap.current = null
      setView((v) => (v.scale > 1.05 ? FIT_VIEW : zoomAt(v, DOUBLE_TAP_ZOOM, p)))
    } else {
      lastTap.current = { time: now, point: p }
    }
  }

  if (!page) return null

  return (
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-label={LABELS.viewer[locale]}
    >
      <div className={styles.topBar}>
        <p className={styles.counter} aria-live="polite">
          {LABELS.page[locale]} {index + 1} / {pages.length}
        </p>
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.iconBtn}
            onClick={() => setView((v) => zoomAt(v, v.scale / 1.5, CENTER))}
            disabled={view.scale <= 1}
            aria-label={LABELS.zoomOut[locale]}
            title={LABELS.zoomOut[locale]}
          >
            <ZoomOutIcon />
          </button>
          <button
            type="button"
            className={styles.iconBtn}
            onClick={() => setView((v) => zoomAt(v, v.scale * 1.5, CENTER))}
            disabled={view.scale >= maxScale}
            aria-label={LABELS.zoomIn[locale]}
            title={LABELS.zoomIn[locale]}
          >
            <ZoomInIcon />
          </button>
          <button
            ref={closeButtonRef}
            type="button"
            className={styles.iconBtn}
            onClick={close}
            aria-label={LABELS.closeViewer[locale]}
            title={LABELS.closeViewer[locale]}
          >
            <CloseIcon />
          </button>
        </div>
      </div>

      <div
        ref={stageRef}
        className={`${styles.stage} ${dragging ? styles.dragging : ''} ${
          view.scale > 1 ? styles.zoomed : ''
        }`}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        {fit > 0 && (
          <img
            key={page.src}
            src={page.src}
            alt={pageAlt(locale, page.number)}
            className={styles.image}
            draggable={false}
            style={{
              width: fit,
              height: fit,
              transform: `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.scale})`,
            }}
          />
        )}
        <button
          type="button"
          className={`${styles.sideBtn} ${styles.sidePrev}`}
          onClick={() => goTo(index - 1)}
          onPointerDown={(e) => e.stopPropagation()}
          disabled={isFirst}
          aria-label={LABELS.prev[locale]}
          title={LABELS.prev[locale]}
        >
          <ChevronLeftIcon size={24} />
        </button>
        <button
          type="button"
          className={`${styles.sideBtn} ${styles.sideNext}`}
          onClick={() => goTo(index + 1)}
          onPointerDown={(e) => e.stopPropagation()}
          disabled={isLast}
          aria-label={LABELS.next[locale]}
          title={LABELS.next[locale]}
        >
          <ChevronRightIcon size={24} />
        </button>
      </div>

      <p className={styles.hint}>
        {touchUi ? LABELS.viewerHintTouch[locale] : LABELS.viewerHintPointer[locale]}
      </p>
    </div>
  )
}
