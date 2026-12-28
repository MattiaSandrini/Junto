import { Vector3, type Group } from 'three'
import type { SurfaceAttachment } from '../domain/attach'
import type { Vec3 } from '../domain/math'

import { HIGHLIGHT } from './palette'

export { HIGHLIGHT }

export type MenuOpener = (x: number, y: number, hit: SurfaceAttachment, surface: string) => void

export function axisLabel(axis: Vec3): string {
  if (Math.abs(axis[0]) > Math.abs(axis[1]) && Math.abs(axis[0]) > Math.abs(axis[2])) {
    return axis[0] > 0 ? '+X' : '−X'
  }
  if (Math.abs(axis[1]) >= Math.abs(axis[2])) return axis[1] > 0 ? '+Y' : '−Y'
  return axis[2] > 0 ? '+Z' : '−Z'
}

export function localPoint(group: Group | null, point: Vector3): Vec3 | null {
  if (!group) return null
  const v = point.clone()
  group.worldToLocal(v)
  return [v.x, v.y, v.z]
}
