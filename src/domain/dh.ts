import {
  type Mat4,
  identity,
  mul,
  mulAll,
  rotationX,
  rotationZ,
  translation,
} from './math'

/**
 * Denavit-Hartenberg conventions.
 *
 * - 'standard' (classic, distal frames):  T = Rz(theta) * Tz(d) * Tx(a) * Rx(alpha)
 * - 'craig' (modified, proximal frames):  T = Rx(alpha) * Tx(a) * Rz(theta) * Tz(d)
 */
export type DHConvention = 'standard' | 'craig'

export interface DHParams {
  theta: number
  d: number
  a: number
  alpha: number
}

/** Wrap an angle into (-pi, pi]. */
export function wrapAngle(angle: number): number {
  let a = angle % (2 * Math.PI)
  if (a > Math.PI) a -= 2 * Math.PI
  if (a <= -Math.PI) a += 2 * Math.PI
  return a
}

export function dhTransform(params: DHParams, convention: DHConvention = 'standard'): Mat4 {
  const { theta, d, a, alpha } = params
  if (convention === 'standard') {
    // Rz(theta) * Tz(d) * Tx(a) * Rx(alpha)
    return mulAll(rotationZ(theta), translation(0, 0, d), translation(a, 0, 0), rotationX(alpha))
  }
  // Rx(alpha) * Tx(a) * Rz(theta) * Tz(d)
  return mulAll(rotationX(alpha), translation(a, 0, 0), rotationZ(theta), translation(0, 0, d))
}

/**
 * Extract the four DH parameters from a homogeneous transform.
 * Exact when T has the structure of the chosen convention (i.e. the frames
 * satisfy the DH rules); for arbitrary transforms the values are a
 * best-effort projection (see projectToDH / residual in later milestones).
 */
export function decomposeDH(T: Mat4, convention: DHConvention = 'standard'): DHParams {
  if (convention === 'standard') {
    const theta = Math.atan2(T[4], T[0])
    const alpha = Math.atan2(T[9], T[10])
    const d = T[11]
    const a = Math.cos(theta) * T[3] + Math.sin(theta) * T[7]
    return { theta: wrapAngle(theta), d, a, alpha: wrapAngle(alpha) }
  }
  const theta = Math.atan2(-T[1], T[0])
  const alpha = Math.atan2(-T[6], T[10])
  const a = T[3]
  const d = -Math.sin(alpha) * T[7] + Math.cos(alpha) * T[11]
  return { theta: wrapAngle(theta), d, a, alpha: wrapAngle(alpha) }
}

/** Product T_0^n of a DH table. */
export function dhChain(params: DHParams[], convention: DHConvention = 'standard'): Mat4 {
  return params.reduce<Mat4>(
    (acc, p) => mul(acc, dhTransform(p, convention)),
    identity(),
  )
}
