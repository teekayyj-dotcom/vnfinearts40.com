import { lazy, Suspense, type CSSProperties, type RefObject } from 'react'
import keyVisualPng from '@/assets/brand/key-visual-40.png'
import keyVisualWebp from '@/assets/brand/key-visual-40.webp'
import titlePng from '@/assets/brand/key-visual-title.png'
import titleWebp from '@/assets/brand/key-visual-title.webp'
import type { SceneBleed, SceneIntro } from '@/three/scenes/ComingSoonScene'
import styles from './ComingSoon.module.css'

const ComingSoonScene = lazy(() => import('@/three/scenes/ComingSoonScene'))

const KEY_VISUAL_WIDTH = 794
const KEY_VISUAL_HEIGHT = 525
const TITLE_WIDTH = 246
const TITLE_HEIGHT = 122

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
 * The "40" key visual, in two layers from the designer (Asset 3.1 + 3.2):
 * - the "40" and its artwork ring, with an empty centre. The static image is always rendered
 *   first (it is the LCP element); the WebGL layer mounts on top when ready and the image is
 *   hidden only once the canvas has fully faded in.
 * - the bilingual title block, an <img> laid over the centre of the ring (on top of the canvas,
 *   so it stays crisp). Decorative: the h1 and the main alt text carry the words.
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
      <picture>
        <source srcSet={titleWebp} type="image/webp" />
        <img
          src={titlePng}
          alt=""
          aria-hidden="true"
          width={TITLE_WIDTH}
          height={TITLE_HEIGHT}
          decoding="async"
          className={styles.keyVisualTitle}
        />
      </picture>
    </div>
  )
}
