import { cross, dot, normalize, type Vec3 } from '../domain/math'
import { RotationRings, ringVector, type RingAxis } from './RotationRings'
import type { PoseProp } from './transform'

const STEP = Math.PI / 12
const SNAP_COS = Math.cos((5 * Math.PI) / 180)
const CANDIDATES: Vec3[] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
]

function rotateAround(v: Vec3, k: Vec3, angle: number): Vec3 {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  const kv = dot(k, v) * (1 - c)
  const cx = cross(k, v)
  return [
    v[0] * c + cx[0] * s + k[0] * kv,
    v[1] * c + cx[1] * s + k[1] * kv,
    v[2] * c + cx[2] * s + k[2] * kv,
  ]
}

function softSnap(v: Vec3): Vec3 {
  const n = normalize(v)
  let best = -Infinity
  let chosen: Vec3 = n
  for (const c of CANDIDATES) {
    const d = dot(n, c)
    if (d > best) {
      best = d
      chosen = c
    }
  }
  return best > SNAP_COS ? normalize(chosen) : n
}

/**
 * CAD-style rotation rings for the selected joint's axis (in its parent
 * frame). Dragging rotates the axis vector in 15° steps, snapping to the
 * frame axes when close. End-effector orientation uses OrientationGizmo.
 */
export function AxisGizmo({
  axis,
  pose,
  onChange,
}: {
  axis: Vec3
  pose: PoseProp
  onChange: (axis: Vec3) => void
}) {
  return (
    <RotationRings
      pose={pose}
      radius={0.34}
      step={STEP}
      start={() => normalize(axis)}
      onRotate={(ringAxis: RingAxis, snapped: number, startAxis: Vec3) =>
        onChange(softSnap(rotateAround(startAxis, ringVector(ringAxis), snapped)))
      }
    />
  )
}
