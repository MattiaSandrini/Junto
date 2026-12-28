import { useEffect, useState } from 'react'
import { AxesTriad } from './AxesTriad'
import type { PoseProp } from './transform'

const IDENTITY_POSE: PoseProp = { position: [0, 0, 0], quaternion: [0, 0, 0, 1] }

/**
 * Editable DH frame visual. Axes use the standard RGB triad; the origin dot
 * carries selection / validation state. Pressing the origin highlights it
 * with a bright dot so the click target gives feedback.
 */
export function FrameVisual({
  pose,
  selected,
  checked,
  invalid,
  reference,
  implicit,
  order = 0,
  axisLabels,
  onSelect,
}: {
  pose: PoseProp
  selected: boolean
  checked: boolean
  invalid: boolean
  reference?: boolean
  /** Implicit DH frame 0 anchored to the first joint. */
  implicit?: boolean
  /** Deterministic draw order for axes (higher wins on overlaps). */
  order?: number
  /** Optional per-axis labels (local X/Y/Z), e.g. N/S/A on the tool frame. */
  axisLabels?: [string, string, string]
  onSelect?: () => void
}) {
  const [hover, setHover] = useState(false)
  const [pressed, setPressed] = useState(false)

  useEffect(() => {
    if (!pressed) return
    const up = () => setPressed(false)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    return () => {
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
    }
  }, [pressed])

  useEffect(
    () => () => {
      document.body.style.cursor = ''
    },
    [],
  )

  const dotColor = implicit
    ? '#cbd5e1'
    : reference
    ? '#d96bff'
    : pressed
      ? '#ffffff'
      : selected
        ? '#f59e0b'
        : hover
          ? '#e2e8f0'
          : !checked
            ? '#94a3b8'
            : invalid
              ? '#fbbf24'
              : '#22c55e'
  const dotRadius = pressed ? 0.046 : selected ? 0.036 : hover ? 0.031 : 0.025

  return (
    <group position={pose.position} quaternion={pose.quaternion}>
      <AxesTriad
        pose={IDENTITY_POSE}
        length={implicit ? 0.18 : reference ? 0.16 : selected ? 0.26 : 0.21}
        renderOrder={order}
        depthTest={false}
        labels={axisLabels}
      />
      <mesh renderOrder={Math.max(0, order - 1)}>
        <sphereGeometry args={[dotRadius, 16, 16]} />
        <meshBasicMaterial color={dotColor} />
      </mesh>
      {onSelect && (
        <mesh
          onClick={(e) => {
            e.stopPropagation()
            onSelect()
          }}
          onPointerDown={(e) => {
            e.stopPropagation()
            setPressed(true)
          }}
          onPointerUp={(e) => {
            e.stopPropagation()
            setPressed(false)
          }}
          onPointerOver={(e) => {
            e.stopPropagation()
            setHover(true)
            document.body.style.cursor = 'pointer'
          }}
          onPointerOut={() => {
            setHover(false)
            setPressed(false)
            document.body.style.cursor = ''
          }}
          onContextMenu={(e) => {
            e.stopPropagation()
            e.nativeEvent.preventDefault()
          }}
        >
          <sphereGeometry args={[0.12, 12, 12]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}
    </group>
  )
}
