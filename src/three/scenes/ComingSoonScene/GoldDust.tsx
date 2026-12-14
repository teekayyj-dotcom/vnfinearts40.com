import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  MathUtils,
  Vector2,
  Vector3,
} from 'three'
import type { ShaderMaterial } from 'three'
import fragmentShader from '@/three/shaders/goldDust.frag.glsl?raw'
import vertexShader from '@/three/shaders/goldDust.vert.glsl?raw'
import type { PointerRef } from './pointer'
import type { SceneIntro } from './types'

const GOLD = '#e0c49a' // between --color-gold and --color-cream: reads as light, not as UI colour
const DEPTH = 1.6 // half depth of the dust box, world units

/** Small deterministic PRNG so the field is identical on every mount (and render stays pure). */
function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function createDustGeometry(count: number): BufferGeometry {
  const random = mulberry32(1986)
  const positions = new Float32Array(count * 3)
  const seeds = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    positions[i * 3] = random() * 2 - 1
    positions[i * 3 + 1] = random() * 2 - 1
    positions[i * 3 + 2] = random() * 2 - 1
    seeds[i * 3] = random()
    seeds[i * 3 + 1] = random()
    seeds[i * 3 + 2] = random() ** 2 // mostly small specks, a few larger motes
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  geometry.setAttribute('aSeed', new BufferAttribute(seeds, 3))
  return geometry
}

interface GoldDustProps {
  count: number
  intro: RefObject<SceneIntro>
  pointer: PointerRef
}

export function GoldDust({ count, intro, pointer }: GoldDustProps) {
  const viewport = useThree((state) => state.viewport)
  const dpr = useThree((state) => state.viewport.dpr)
  const geometry = useMemo(() => createDustGeometry(count), [count])
  const materialRef = useRef<ShaderMaterial>(null)

  // Created outside JSX, so R3F won't dispose it for us.
  useEffect(() => () => geometry.dispose(), [geometry])

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uReveal: { value: 0 },
      uPixelRatio: { value: 1 },
      uSize: { value: 90 },
      uBounds: { value: new Vector3(1, 1, DEPTH) },
      uParallax: { value: new Vector2() },
      uColor: { value: new Color(GOLD) },
      uOpacity: { value: 0.55 },
    }),
    [],
  )

  useFrame((state, delta) => {
    const material = materialRef.current
    if (!material) return
    const u = material.uniforms
    if (u.uTime) u.uTime.value = state.clock.elapsedTime
    if (u.uReveal) u.uReveal.value = MathUtils.smoothstep(intro.current.reveal, 0.1, 0.9)
    if (u.uPixelRatio) u.uPixelRatio.value = dpr
    if (u.uBounds) (u.uBounds.value as Vector3).set(viewport.width / 2, viewport.height / 2, DEPTH)
    if (u.uParallax) {
      const parallax = u.uParallax.value as Vector2
      parallax.x = MathUtils.damp(parallax.x, pointer.current.x, 1.2, delta)
      parallax.y = MathUtils.damp(parallax.y, -pointer.current.y, 1.2, delta)
    }
  })

  return (
    <points geometry={geometry} renderOrder={1} frustumCulled={false}>
      <shaderMaterial
        ref={materialRef}
        uniforms={uniforms}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        transparent
        premultipliedAlpha
        blending={AdditiveBlending}
        depthWrite={false}
      />
    </points>
  )
}
