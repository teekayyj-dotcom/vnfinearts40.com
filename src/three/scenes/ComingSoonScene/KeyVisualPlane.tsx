import { useTexture } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useCallback, useMemo, useRef, type RefObject } from 'react'
import {
  Color,
  LinearMipmapLinearFilter,
  MathUtils,
  NoColorSpace,
  Vector2,
  type Mesh,
  type ShaderMaterial,
  type Texture,
} from 'three'
import fragmentShader from '@/three/shaders/keyVisual.frag.glsl?raw'
import vertexShader from '@/three/shaders/keyVisual.vert.glsl?raw'
import type { PointerRef } from './pointer'
import type { SceneBleed, SceneIntro } from './types'

const GOLD = '#c59e6f' // --color-gold
const MAX_TILT_X = 0.05 // radians, ≈ 2.9°
const MAX_TILT_Y = 0.075 // radians, ≈ 4.3°
const LIGHT_HOLD_MS = 1800

interface KeyVisualPlaneProps {
  src: string
  aspect: number
  bleed: SceneBleed
  intro: RefObject<SceneIntro>
  pointer: PointerRef
  onFirstFrame?: () => void
}

export function KeyVisualPlane({
  src,
  aspect,
  bleed,
  intro,
  pointer,
  onFirstFrame,
}: KeyVisualPlaneProps) {
  const maxAnisotropy = useThree((state) => state.gl.capabilities.getMaxAnisotropy())
  const viewportWidth = useThree((state) => state.viewport.width)

  const configure = useCallback(
    (loaded: Texture | Texture[]) => {
      const list = Array.isArray(loaded) ? loaded : [loaded]
      for (const texture of list) {
        // Pass the PNG's sRGB bytes straight through: the shader applies no colour
        // conversion, so the plane matches the <img> pixel for pixel.
        texture.colorSpace = NoColorSpace
        texture.premultiplyAlpha = true
        texture.minFilter = LinearMipmapLinearFilter
        texture.anisotropy = Math.min(8, maxAnisotropy)
        texture.needsUpdate = true
      }
    },
    [maxAnisotropy],
  )
  const texture = useTexture(src, configure)

  const uniforms = useMemo(
    () => ({
      uMap: { value: texture },
      uTime: { value: 0 },
      uReveal: { value: 0 },
      uLightPos: { value: new Vector2(0.5, 0.5) },
      uLight: { value: 0 },
      uGold: { value: new Color(GOLD) },
    }),
    [texture],
  )

  const meshRef = useRef<Mesh>(null)
  const materialRef = useRef<ShaderMaterial>(null)
  const firstFrameSent = useRef(false)

  // Fit the plane into the canvas minus the bleed; the canvas box is the <img> box plus bleed,
  // and at z = 0 one world unit maps linearly to CSS pixels, so the plane lands exactly on the image.
  const width = viewportWidth / (1 + 2 * bleed.x)
  const height = width / aspect

  useFrame((state, delta) => {
    const mesh = meshRef.current
    const material = materialRef.current
    if (!mesh || !material) return
    const u = material.uniforms
    const reveal = intro.current.reveal
    const t = state.clock.elapsedTime
    const p = pointer.current

    if (u.uTime) u.uTime.value = t
    if (u.uReveal) u.uReveal.value = reveal

    // Tilt towards the pointer, eased in with the reveal so the first frame is flat.
    const idleX = Math.sin(t * 0.21) * 0.006
    const idleY = Math.cos(t * 0.17) * 0.009
    const targetX = (p.y * MAX_TILT_X + idleX) * reveal
    const targetY = (p.x * MAX_TILT_Y + idleY) * reveal
    mesh.rotation.x = MathUtils.damp(mesh.rotation.x, targetX, 2.5, delta)
    mesh.rotation.y = MathUtils.damp(mesh.rotation.y, targetY, 2.5, delta)

    // Pointer light: canvas coords → plane uv (v up), fading out when the pointer rests.
    const lightU = p.canvasX * (1 + 2 * bleed.x) - bleed.x
    const lightV = 1 - (p.canvasY * (1 + 2 * bleed.y) - bleed.y)
    const active = p.lastMove > 0 && performance.now() - p.lastMove < LIGHT_HOLD_MS ? 1 : 0
    if (u.uLightPos) {
      const pos = u.uLightPos.value as Vector2
      pos.x = MathUtils.damp(pos.x, lightU, 4, delta)
      pos.y = MathUtils.damp(pos.y, lightV, 4, delta)
    }
    if (u.uLight) {
      u.uLight.value = MathUtils.damp(u.uLight.value as number, active * reveal, 1.5, delta)
    }

    if (!firstFrameSent.current) {
      firstFrameSent.current = true
      onFirstFrame?.()
    }
  })

  return (
    <mesh ref={meshRef} renderOrder={0}>
      <planeGeometry args={[width, height, 1, 1]} />
      <shaderMaterial
        ref={materialRef}
        uniforms={uniforms}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        transparent
        premultipliedAlpha
        depthWrite
      />
    </mesh>
  )
}
