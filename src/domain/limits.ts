import type { Joint } from './sketch'
import { PRISMATIC_TRAVEL } from './attach'

export const REVOLUTE_LIMIT = Math.PI

/** Clamp a joint value (radians for revolute, linear for prismatic) to its limits. */
export function clampJointValue(joint: Pick<Joint, 'type'>, value: number): number {
  const limit = joint.type === 'revolute' ? REVOLUTE_LIMIT : PRISMATIC_TRAVEL
  return Math.max(-limit, Math.min(limit, value))
}
