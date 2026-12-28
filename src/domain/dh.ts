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
 * Denavit-Hartenberg parameters (standard / distal convention):
 * T = Rz(theta) * Tz(d) * Tx(a) * Rx(alpha).
 */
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

export function dhTransform(params: DHParams): Mat4 {
  const { theta, d, a, alpha } = params
  return mulAll(rotationZ(theta), translation(0, 0, d), translation(a, 0, 0), rotationX(alpha))
}

/**
 * Extract the four DH parameters from a homogeneous transform.
 * Exact when T has the standard DH structure; for arbitrary transforms the
 * values are a best-effort projection (residual stays visible in the UI).
 */
export function decomposeDH(T: Mat4): DHParams {
  const theta = Math.atan2(T[4], T[0])
  const alpha = Math.atan2(T[9], T[10])
  const d = T[11]
  const a = Math.cos(theta) * T[3] + Math.sin(theta) * T[7]
  return { theta: wrapAngle(theta), d, a, alpha: wrapAngle(alpha) }
}

/** Product T_0^n of a DH table. */
export function dhChain(params: DHParams[]): Mat4 {
  return params.reduce<Mat4>((acc, p) => mul(acc, dhTransform(p)), identity())
}
