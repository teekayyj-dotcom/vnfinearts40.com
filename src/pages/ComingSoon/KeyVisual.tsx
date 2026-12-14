import { lazy, Suspense, type CSSProperties, type RefObject } from 'react'
import keyVisualPng from '@/assets/brand/key-visual-40.png'
import keyVisualWebp from '@/assets/brand/key-visual-40.webp'
import type { SceneBleed, SceneIntro } from '@/three/scenes/ComingSoonScene'
import styles from './ComingSoon.module.css'

const ComingSoonScene = lazy(() => import('@/three/scenes/ComingSoonScene'))

const KEY_VISUAL_WIDTH = 794
const KEY_VISUAL_HEIGHT = 525

/** Room around the image for tilt and dust, as a fraction of its size per side. */
const BLEED: SceneBleed = { x: 0.14, y: 0.22 }

// Custom properties only (layout config shared with the scene), not state.
const bleedStyle = { '--bleed-x': BLEED.x, '--bleed-y': BLEED.y } as CSSProperties

export type SceneStatus = 'off' | 'loading' | 'shown' | 'failed'

interface KeyVisualProps {
  alt: string
  /** Mount the WebGL layer (motion allowed, WebGL available, page idle). */
  sceneEnabled: boolean
  sceneStatus: SceneStatus
  intro: RefObject<SceneIntro>
  onSceneReady: () => void
  onSceneError: () => void
}

/**
 * The "40" key visual. The static image is always rendered first (it is the LCP element);
 * the WebGL layer mounts on top when ready and the image is hidden only once the canvas
 * has fully faded in.
 */
export function KeyVisual({
  alt,
  sceneEnabled,
  sceneStatus,
  intro,
  onSceneReady,
  onSceneError,
}: KeyVisualProps) {
  return (
    <div className={styles.media} style={bleedStyle} data-scene={sceneStatus}>
      <picture>
        <source srcSet={keyVisualWebp} type="image/webp" />
        <img
          src={keyVisualPng}
          alt={alt}
          width={KEY_VISUAL_WIDTH}
          height={KEY_VISUAL_HEIGHT}
          fetchPriority="high"
          decoding="sync"
          className={styles.keyVisual}
        />
      </picture>
      {sceneEnabled && sceneStatus !== 'failed' && (
        <Suspense fallback={null}>
          <ComingSoonScene
            src={keyVisualWebp}
            aspect={KEY_VISUAL_WIDTH / KEY_VISUAL_HEIGHT}
            bleed={BLEED}
            intro={intro}
            onReady={onSceneReady}
            onError={onSceneError}
            className={styles.sceneLayer}
          />
        </Suspense>
      )}
    </div>
  )
}
