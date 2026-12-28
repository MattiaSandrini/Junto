import type { JointType } from './sketch'
import type { Vec3 } from './math'

export const REVOLUTE_RADIUS = 0.085
export const REVOLUTE_HALF_HEIGHT = 0.12
export const PRISMATIC_HALF_WIDTH = 0.09
export const PRISMATIC_HALF_HEIGHT = 0.1
/** Rail half-length in the 3D view. */
export const PRISMATIC_RAIL_HALF = 0.35
/** Slider travel limit: the block stays on the rail down to the last millimetre. */
export const PRISMATIC_TRAVEL = PRISMATIC_RAIL_HALF - PRISMATIC_HALF_HEIGHT

export interface SurfaceAttachment {
  offset: Vec3
  axis: Vec3
}

function rotateZ(v: Vec3, angle: number): Vec3 {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  return [c * v[0] - s * v[1], s * v[0] + c * v[1], v[2]]
}

/** Express a proximal-frame point/direction in the joint's distal frame. */
function toDistal(p: Vec3, n: Vec3, jointType: JointType, q: number): SurfaceAttachment {
  if (jointType === 'revolute') {
    return { offset: rotateZ(p, -q), axis: rotateZ(n, -q) }
  }
  return { offset: [p[0], p[1], p[2]], axis: [n[0], n[1], n[2]] }
}

/** Top or bottom cap of a revolute cylinder: on the joint axis, normal along +/-z. */
export function revoluteCap(side: 'top' | 'bottom', q: number): SurfaceAttachment {
  const z = side === 'top' ? REVOLUTE_HALF_HEIGHT : -REVOLUTE_HALF_HEIGHT
  return toDistal([0, 0, z], [0, 0, side === 'top' ? 1 : -1], 'revolute', q)
}

/** Lateral side of a revolute cylinder: snaps to the nearest 45° at mid-height. */
export function revoluteSide(localPoint: Vec3, q: number): SurfaceAttachment {
  const step = Math.PI / 4
  const angle = Math.round(Math.atan2(localPoint[1], localPoint[0]) / step) * step
  const dir: Vec3 = [Math.cos(angle), Math.sin(angle), 0]
  const p: Vec3 = [dir[0] * REVOLUTE_RADIUS, dir[1] * REVOLUTE_RADIUS, 0]
  return toDistal(p, dir, 'revolute', q)
}

/**
 * Nearest face center of the prismatic block. Coordinates given relative to
 * the block center equal the distal-frame offset (the block center is the
 * distal origin).
 */
export function prismaticFace(blockPoint: Vec3): SurfaceAttachment {
  const ax = Math.abs(blockPoint[0]) / PRISMATIC_HALF_WIDTH
  const ay = Math.abs(blockPoint[1]) / PRISMATIC_HALF_WIDTH
  const az = Math.abs(blockPoint[2]) / PRISMATIC_HALF_HEIGHT
  if (ax >= ay && ax >= az) {
    const sx = blockPoint[0] >= 0 ? 1 : -1
    return { offset: [sx * PRISMATIC_HALF_WIDTH, 0, 0], axis: [sx, 0, 0] }
  }
  if (ay >= az) {
    const sy = blockPoint[1] >= 0 ? 1 : -1
    return { offset: [0, sy * PRISMATIC_HALF_WIDTH, 0], axis: [0, sy, 0] }
  }
  const sz = blockPoint[2] >= 0 ? 1 : -1
  return { offset: [0, 0, sz * PRISMATIC_HALF_HEIGHT], axis: [0, 0, sz] }
}

/** Base plate: the top center coincides with the base (world) frame. */
export function baseTop(): SurfaceAttachment {
  return { offset: [0, 0, 0], axis: [0, 0, 1] }
}

/**
 * Distance a joint mounted straight on a flat surface must be lifted along the
 * surface normal so its fixed body rests on the surface instead of sinking
 * through it. Revolute: half the cylinder height. Prismatic: half the block
 * height, because the block is the fixed mount (the rail is the moving part).
 */
export function jointMountLift(type: JointType): number {
  return type === 'revolute' ? REVOLUTE_HALF_HEIGHT : PRISMATIC_HALF_HEIGHT
}

export const LINK_RADIUS = 0.042
export const DEFAULT_LINK_LENGTH = 0.4

/** Far end face of a link beam: local coords in the link frame. */
export function linkEndSurface(length: number): { point: Vec3; normal: Vec3 } {
  return { point: [0, 0, length], normal: [0, 0, 1] }
}

/** Lateral side of a link beam: snaps to the nearest 45° at mid-length. */
export function linkSideSurface(
  localPoint: Vec3,
  length: number,
): { point: Vec3; normal: Vec3 } {
  const step = Math.PI / 4
  const angle = Math.round(Math.atan2(localPoint[1], localPoint[0]) / step) * step
  const dir: Vec3 = [Math.cos(angle), Math.sin(angle), 0]
  return {
    point: [dir[0] * LINK_RADIUS, dir[1] * LINK_RADIUS, length / 2],
    normal: dir,
  }
}
