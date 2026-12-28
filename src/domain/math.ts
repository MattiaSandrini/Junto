/**
 * Minimal 4x4 matrix helpers (row-major storage) and 3D vector utilities.
 * Pure TypeScript — no React or three.js dependency, so everything here is
 * unit-testable in Node.
 */

export type Vec3 = [number, number, number]
export type Mat4 = number[]

export function identity(): Mat4 {
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
}

export function mul(a: Mat4, b: Mat4): Mat4 {
  const out = new Array<number>(16).fill(0)
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      let s = 0
      for (let k = 0; k < 4; k++) s += a[r * 4 + k] * b[k * 4 + c]
      out[r * 4 + c] = s
    }
  }
  return out
}

export function mulAll(...mats: Mat4[]): Mat4 {
  return mats.reduce((acc, m) => mul(acc, m), identity())
}

export function translation(x: number, y: number, z: number): Mat4 {
  return [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z, 0, 0, 0, 1]
}

export function rotationX(angle: number): Mat4 {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  return [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0, 0, 0, 0, 1]
}

export function rotationY(angle: number): Mat4 {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, 0, 0, 0, 1]
}

export function rotationZ(angle: number): Mat4 {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  return [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
}

/** Transform a point (w = 1). */
export function transformPoint(m: Mat4, p: Vec3): Vec3 {
  return [
    m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3],
    m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7],
    m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11],
  ]
}

/** Transform a direction vector (w = 0). */
export function transformDirection(m: Mat4, v: Vec3): Vec3 {
  return [
    m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
    m[4] * v[0] + m[5] * v[1] + m[6] * v[2],
    m[8] * v[0] + m[9] * v[1] + m[10] * v[2],
  ]
}

export function column(m: Mat4, index: 0 | 1 | 2 | 3): Vec3 {
  return [m[index], m[4 + index], m[8 + index]]
}

export function originOf(m: Mat4): Vec3 {
  return [m[3], m[7], m[11]]
}

export function add(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
}

export function sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}

export function scale(v: Vec3, s: number): Vec3 {
  return [v[0] * s, v[1] * s, v[2] * s]
}

export function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}

export function cross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ]
}

export function length(v: Vec3): number {
  return Math.hypot(v[0], v[1], v[2])
}

export function normalize(v: Vec3): Vec3 {
  const l = length(v)
  return l > 0 ? [v[0] / l, v[1] / l, v[2] / l] : [0, 0, 1]
}

export function approxEqual(a: number, b: number, eps = 1e-9): boolean {
  return Math.abs(a - b) <= eps
}

export function approxEqualVec(a: Vec3, b: Vec3, eps = 1e-9): boolean {
  return approxEqual(a[0], b[0], eps) && approxEqual(a[1], b[1], eps) && approxEqual(a[2], b[2], eps)
}

export function approxEqualMat(a: Mat4, b: Mat4, eps = 1e-9): boolean {
  return a.every((v, i) => approxEqual(v, b[i], eps))
}

/** Rotation matrix aligning the local z axis with `axis` (shortest arc). */
export function alignZToAxis(axis: Vec3): Mat4 {
  const a = normalize(axis)
  const z: Vec3 = [0, 0, 1]
  const c = dot(z, a)
  if (c > 1 - 1e-12) return identity()
  if (c < -1 + 1e-12) return rotationX(Math.PI)
  const v = cross(z, a)
  const s2 = dot(v, v)
  const k = (1 - c) / s2
  const [vx, vy, vz] = v
  // R = c I + [v]x + k v v^T
  const r00 = 1 + k * (vx * vx - s2)
  const r01 = -vz + k * (vx * vy)
  const r02 = vy + k * (vx * vz)
  const r10 = vz + k * (vy * vx)
  const r11 = 1 + k * (vy * vy - s2)
  const r12 = -vx + k * (vy * vz)
  const r20 = -vy + k * (vz * vx)
  const r21 = vx + k * (vz * vy)
  const r22 = 1 + k * (vz * vz - s2)
  return [r00, r01, r02, 0, r10, r11, r12, 0, r20, r21, r22, 0, 0, 0, 0, 1]
}

/** Inverse of a rigid transform (rotation + translation, row-major). */
export function invertRigid(m: Mat4): Mat4 {
  const r00 = m[0], r01 = m[1], r02 = m[2]
  const r10 = m[4], r11 = m[5], r12 = m[6]
  const r20 = m[8], r21 = m[9], r22 = m[10]
  const tx = m[3], ty = m[7], tz = m[11]
  const itx = -(r00 * tx + r10 * ty + r20 * tz)
  const ity = -(r01 * tx + r11 * ty + r21 * tz)
  const itz = -(r02 * tx + r12 * ty + r22 * tz)
  return [
    r00, r10, r20, itx,
    r01, r11, r21, ity,
    r02, r12, r22, itz,
    0, 0, 0, 1,
  ]
}

/** Orientation from RPY angles (radians): R = Rz(rz) * Ry(ry) * Rx(rx). */
export function rotationFromRpy(rpy: Vec3): Mat4 {
  return mulAll(rotationZ(rpy[2]), rotationY(rpy[1]), rotationX(rpy[0]))
}

/** Extract RPY angles (radians) from a rotation matrix R = Rz Ry Rx. */
export function rpyFromRotation(m: Mat4): Vec3 {
  const r20 = Math.max(-1, Math.min(1, m[8]))
  const ry = Math.asin(-r20)
  const cy = Math.cos(ry)
  let rx: number
  let rz: number
  if (Math.abs(cy) > 1e-8) {
    rx = Math.atan2(m[9], m[10])
    rz = Math.atan2(m[4], m[0])
  } else {
    // Gimbal lock: choose rx = 0 and put the full rotation in rz.
    rx = 0
    rz = Math.atan2(-m[1], m[5])
  }
  const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
  return [wrap(rx), wrap(ry), wrap(rz)]
}
