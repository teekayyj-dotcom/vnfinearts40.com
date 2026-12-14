import { useEffect, useRef, useState } from 'react'
import styles from './ComingSoon.module.css'

// Intrinsic canvas size: tiny on purpose. Stretched to the viewport, the browser's bilinear
// upscaling turns the painting into soft fields of colour, with no CSS blur to pay for.
const WIDTH = 48
const HEIGHT = 34

interface AtmosphereBackdropProps {
  src: string
  /** Start loading only after first paint/idle, so it never competes with the LCP image. */
  enabled: boolean
}

/**
 * "Vùng cao" (M.Vinh, 2020) as a dark, blurred, slowly breathing atmosphere behind the page.
 * Drawn to a canvas rather than an <img>, so it can never become the LCP element.
 */
export function AtmosphereBackdrop({ src, enabled }: AtmosphereBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    const image = new Image()
    image.decoding = 'async'
    image.src = src
    image
      .decode()
      .then(() => {
        const context = canvasRef.current?.getContext('2d')
        if (cancelled || !context) return
        context.imageSmoothingQuality = 'high'
        context.drawImage(image, 0, 0, WIDTH, HEIGHT)
        setReady(true)
      })
      .catch(() => {
        // Purely decorative: if it fails, the plain background stays.
      })
    return () => {
      cancelled = true
    }
  }, [src, enabled])

  return (
    <div className={styles.backdrop} aria-hidden="true">
      <canvas
        ref={canvasRef}
        width={WIDTH}
        height={HEIGHT}
        className={styles.backdropCanvas}
        data-ready={ready}
      />
    </div>
  )
}
