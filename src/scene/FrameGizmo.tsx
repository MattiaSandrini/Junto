import { useAppStore } from '../store'
import type { Vec3 } from '../domain/math'
import { RotationRings, rotateRpyAboutLocalAxis } from './RotationRings'
import type { PoseProp } from './transform'

/**
 * Orientation rings around the selected DH frame. Dragging rotates the frame
 * about its own local X/Y/Z axis in 5° steps; numeric fields remain available
 * for exact values.
 */
export function FrameGizmo({
  frameId,
  rpy,
  pose,
}: {
  frameId: string
  rpy: Vec3
  pose: PoseProp
}) {
  const updateFrame = useAppStore((s) => s.updateFrame)
  return (
    <RotationRings
      pose={pose}
      radius={0.3}
      step={Math.PI / 36}
      freezeFrame
      tube={0.009}
      hitTube={0.05}
      idleOpacity={0.76}
      start={() => [...rpy] as Vec3}
      onRotate={(ringAxis, snapped, startRpy) =>
        updateFrame(frameId, { rpy: rotateRpyAboutLocalAxis(startRpy, ringAxis, snapped) })
      }
    />
  )
}
