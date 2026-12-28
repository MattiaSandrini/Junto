import { Matrix4, Quaternion, Vector3 } from 'three'
import type { Mat4, Vec3 } from '../domain/math'

export interface PoseProp {
  position: [number, number, number]
  quaternion: [number, number, number, number]
}

/** Convert a row-major 4x4 matrix into R3F position + quaternion props. */
export function toPose(m: Mat4): PoseProp {
  const mat = new Matrix4().set(
    m[0], m[1], m[2], m[3],
    m[4], m[5], m[6], m[7],
    m[8], m[9], m[10], m[11],
    m[12], m[13], m[14], m[15],
  )
  const pos = new Vector3()
  const quat = new Quaternion()
  const scl = new Vector3()
  mat.decompose(pos, quat, scl)
  return { position: [pos.x, pos.y, pos.z], quaternion: [quat.x, quat.y, quat.z, quat.w] }
}

export function beamBetween(
  a: Vec3,
  b: Vec3,
): { position: [number, number, number]; quaternion: [number, number, number, number]; length: number } | null {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const dz = b[2] - a[2]
  const len = Math.hypot(dx, dy, dz)
  if (len < 1e-6) return null
  const dir = new Vector3(dx / len, dy / len, dz / len)
  const q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir)
  return {
    position: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
    quaternion: [q.x, q.y, q.z, q.w],
    length: len,
  }
}
