import { useEffect, useMemo } from 'react'
import { CanvasTexture, SRGBColorSpace } from 'three'
import { SCENE } from './palette'

/** Floor grid patch: 2 m square, 10 cm cells, every 5th line drawn heavier. */
const SIZE = 2
const CELLS = 20
const MAJOR_EVERY = 5
const PX = 1024
/** Just below the base plate (robot z, floor plane) so it never z-fights the plate. */
const Z = -0.063

function makeGridTexture(): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = PX
  canvas.height = PX
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, PX, PX)
  const cell = PX / CELLS
  for (let i = 0; i <= CELLS; i++) {
    const p = Math.round(i * cell) + 0.5
    const major = i % MAJOR_EVERY === 0
    ctx.strokeStyle = major ? SCENE.gridMajor : SCENE.gridMinor
    ctx.lineWidth = major ? 2.4 : 1.2
    ctx.beginPath()
    ctx.moveTo(p, 0)
    ctx.lineTo(p, PX)
    ctx.moveTo(0, p)
    ctx.lineTo(PX, p)
    ctx.stroke()
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  texture.needsUpdate = true
  return texture
}

/**
 * Drafting grid on the floor under the robot, drawn as a texture so major and
 * minor lines can have different weights. Hidden from snapshots (export-hide).
 */
export function GroundGrid() {
  const texture = useMemo(makeGridTexture, [])
  useEffect(() => () => texture.dispose(), [texture])
  return (
    <group name="junto-export-hide">
      <mesh position={[0, 0, Z]} renderOrder={-2}>
        <planeGeometry args={[SIZE, SIZE]} />
        <meshBasicMaterial map={texture} transparent depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  )
}
