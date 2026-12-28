import type { Vec3 } from './math'

export type AxisAngles = [number, number, number]

/**
 * Compose an axis direction from three angles (radians) about the parent
 * X, Y and Z axes, applied in that order (equivalent to Rz * Ry * Rx * +Z).
 */
export function axisFromAngles([rx, ry, rz]: AxisAngles): Vec3 {
  const cx = Math.cos(rx)
  const sx = Math.sin(rx)
  const cy = Math.cos(ry)
  const sy = Math.sin(ry)
  const cz = Math.cos(rz)
  const sz = Math.sin(rz)
  return [
    cx * sy * cz + sx * sz,
    cx * sy * sz - sx * cz,
    cx * cy,
  ]
}

/**
 * Canonical angle representation of a direction: RZ is left at zero so the
 * pair (RX, RY) carries the full direction (spherical coordinates). Adding
 * RZ later rotates the axis about the parent Z axis.
 */
export function anglesFromAxis(axis: Vec3): AxisAngles {
  const len = Math.hypot(axis[0], axis[1], axis[2])
  if (len < 1e-9) return [0, 0, 0]
  const x = axis[0] / len
  const y = axis[1] / len
  const z = axis[2] / len
  const rx = Math.asin(Math.max(-1, Math.min(1, -y)))
  const cx = Math.cos(rx)
  if (Math.abs(cx) < 1e-6) return [rx, 0, 0]
  const ry = Math.atan2(x / cx, z / cx)
  return [rx, ry, 0]
}

/** True when the two directions point the same way (within tolerance). */
export function sameDirection(a: Vec3, b: Vec3): boolean {
  const la = Math.hypot(a[0], a[1], a[2])
  const lb = Math.hypot(b[0], b[1], b[2])
  if (la < 1e-9 || lb < 1e-9) return false
  const dot =
    (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (la * lb)
  return dot > 1 - 1e-7
}
