import type { Vec3 } from '../domain/math'
import { RotationRings, rotateRpyAboutLocalAxis } from './RotationRings'
import type { PoseProp } from './transform'

/**
 * Rotation rings around the end-effector frame, whose orientation is stored
 * as RPY. Dragging rotates about its own local X/Y/Z axis in 15° steps.
 */
export function OrientationGizmo({
  rpy,
  pose,
  onChange,
}: {
  rpy: Vec3
  pose: PoseProp
  onChange: (rpy: Vec3) => void
}) {
  return (
    <RotationRings
      pose={pose}
      radius={0.34}
      step={Math.PI / 12}
      freezeFrame
      start={() => [...rpy] as Vec3}
      onRotate={(ringAxis, snapped, startRpy) =>
        onChange(rotateRpyAboutLocalAxis(startRpy, ringAxis, snapped))
      }
    />
  )
}
