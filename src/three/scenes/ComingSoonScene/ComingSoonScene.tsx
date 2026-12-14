import { Canvas } from '@react-three/fiber'
import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { NoToneMapping, SRGBColorSpace, type WebGLRenderer } from 'three'
import { useInView } from '@/hooks/useInView'
import { usePageVisibility } from '@/hooks/usePageVisibility'
import { GoldDust } from './GoldDust'
import { KeyVisualPlane } from './KeyVisualPlane'
import { createPointerState, type PointerState } from './pointer'
import type { ComingSoonSceneProps } from './types'

const CAMERA_Z = 6
const MOBILE_BREAKPOINT = 768

/**
 * The "40" key visual as a WebGL plane, with a sparse field of gold dust.
 * Default export: loaded with React.lazy so three.js stays in its own chunk.
 */
export default function ComingSoonScene({
  src,
  aspect,
  bleed,
  intro,
  onReady,
  onError,
  className,
}: ComingSoonSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const pointer = useRef<PointerState>(createPointerState())
  const inView = useInView(containerRef, '64px')
  const pageVisible = usePageVisibility()
  const [dustCount] = useState(() =>
    typeof window !== 'undefined' && window.innerWidth < MOBILE_BREAKPOINT ? 120 : 280,
  )

  // Pointer listener on window: the canvas itself is pointer-events: none.
  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      const state = pointer.current
      state.x = (event.clientX / window.innerWidth) * 2 - 1
      state.y = (event.clientY / window.innerHeight) * 2 - 1
      const rect = containerRef.current?.getBoundingClientRect()
      if (rect && rect.width > 0 && rect.height > 0) {
        state.canvasX = (event.clientX - rect.left) / rect.width
        state.canvasY = (event.clientY - rect.top) / rect.height
      }
      state.lastMove = performance.now()
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => window.removeEventListener('pointermove', onMove)
  }, [])

  const handleCreated = useCallback(
    ({ gl }: { gl: WebGLRenderer }) => {
      gl.domElement.addEventListener('webglcontextlost', () => onError?.(), { once: true })
    },
    [onError],
  )

  const readySent = useRef(false)
  const handleFirstFrame = useCallback(() => {
    if (readySent.current) return
    readySent.current = true
    onReady?.()
  }, [onReady])

  return (
    <div ref={containerRef} className={className} aria-hidden="true" data-scene-layer>
      <Canvas
        dpr={[1, 2]}
        // Measure layout size, not the transformed box: the intro scales the parent briefly,
        // and ResizeObserver would not fire again when the transform ends.
        resize={{ offsetSize: true }}
        frameloop={inView && pageVisible ? 'always' : 'never'}
        flat
        camera={{ position: [0, 0, CAMERA_Z], fov: 30, near: 0.1, far: 50 }}
        gl={{
          antialias: true,
          alpha: true,
          premultipliedAlpha: true,
          powerPreference: 'high-performance',
          toneMapping: NoToneMapping,
          outputColorSpace: SRGBColorSpace,
        }}
        events={undefined}
        onCreated={handleCreated}
      >
        <Suspense fallback={null}>
          <KeyVisualPlane
            src={src}
            aspect={aspect}
            bleed={bleed}
            intro={intro}
            pointer={pointer}
            onFirstFrame={handleFirstFrame}
          />
          <GoldDust count={dustCount} intro={intro} pointer={pointer} />
        </Suspense>
      </Canvas>
    </div>
  )
}
