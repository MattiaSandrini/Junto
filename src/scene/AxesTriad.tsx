import { useEffect, useMemo } from 'react'
import { CanvasTexture, SRGBColorSpace } from 'three'
import { SCENE } from './palette'
import type { PoseProp } from './transform'

const LABEL_COLORS = [SCENE.axisX, SCENE.axisY, SCENE.axisZ] as const

function makeLabelTexture(text: string, color: string): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, 128, 128)
  ctx.font = 'italic 600 88px "Source Serif 4", Georgia, serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineWidth = 14
  ctx.strokeStyle = SCENE.paper
  ctx.strokeText(text, 64, 68)
  ctx.fillStyle = color
  ctx.fillText(text, 64, 68)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.needsUpdate = true
  return texture
}

function AxisLabel({
  text,
  color,
  position,
  renderOrder,
}: {
  text: string
  color: string
  position: [number, number, number]
  renderOrder: number
}) {
  const texture = useMemo(() => makeLabelTexture(text, color), [text, color])
  useEffect(() => () => texture.dispose(), [texture])
  return (
    <sprite position={position} scale={[0.085, 0.085, 1]} renderOrder={renderOrder}>
      <spriteMaterial
        map={texture}
        transparent
        depthTest={false}
        depthWrite={false}
        toneMapped={false}
      />
    </sprite>
  )
}

/**
 * RGB axes triad. Frame axes in Frames Lab set `depthTest={false}` and a
 * deterministic renderOrder so overlapping frames overwrite each other cleanly
 * instead of z-fighting, without being tinted by the origin ball.
 * Pass `labels` (one per local X/Y/Z axis) to tag the arrows, e.g. N/S/A on
 * the end-effector frame.
 */
export function AxesTriad({
  pose,
  length = 0.22,
  renderOrder = 0,
  depthTest = true,
  labels,
}: {
  pose: PoseProp
  length?: number
  renderOrder?: number
  depthTest?: boolean
  labels?: [string, string, string]
}) {
  const l = length
  const material = { depthTest, depthWrite: depthTest }
  return (
    <group position={pose.position} quaternion={pose.quaternion}>
      <mesh position={[l / 2, 0, 0]} renderOrder={renderOrder}>
        <boxGeometry args={[l, 0.012, 0.012]} />
        <meshBasicMaterial color={SCENE.axisX} {...material} />
      </mesh>
      <mesh position={[0, l / 2, 0]} renderOrder={renderOrder + 1}>
        <boxGeometry args={[0.012, l, 0.012]} />
        <meshBasicMaterial color={SCENE.axisY} {...material} />
      </mesh>
      <mesh position={[0, 0, l / 2]} renderOrder={renderOrder + 2}>
        <boxGeometry args={[0.012, 0.012, l]} />
        <meshBasicMaterial color={SCENE.axisZ} {...material} />
      </mesh>
      {labels && (
        <>
          <AxisLabel
            text={labels[0]}
            color={LABEL_COLORS[0]}
            position={[l + 0.055, 0, 0]}
            renderOrder={renderOrder + 3}
          />
          <AxisLabel
            text={labels[1]}
            color={LABEL_COLORS[1]}
            position={[0, l + 0.055, 0]}
            renderOrder={renderOrder + 4}
          />
          <AxisLabel
            text={labels[2]}
            color={LABEL_COLORS[2]}
            position={[0, 0, l + 0.055]}
            renderOrder={renderOrder + 5}
          />
        </>
      )}
    </group>
  )
}
