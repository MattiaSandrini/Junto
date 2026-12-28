import { useMemo } from 'react'
import { DoubleSide, FrontSide, Mesh, Quaternion, Vector3 } from 'three'
import type { Vec3 } from '../domain/math'
import type { ThreeEvent } from '@react-three/fiber'
import type { PoseProp } from './transform'

/** Default mesh raycast, restored when leaving Frames Lab. */
const DEFAULT_RAYCAST = Mesh.prototype.raycast
const NO_RAYCAST = () => null

const GRIPPER_PARTS: { position: [number, number, number]; size: [number, number, number] }[] = [
  { position: [-0.015, 0, 0], size: [0.04, 0.18, 0.06] },
  { position: [0.065, 0.07, 0], size: [0.16, 0.04, 0.06] },
  { position: [0.065, -0.07, 0], size: [0.16, 0.04, 0.06] },
]

/**
 * C-shaped parallel gripper opening along the tool axis (+local X), centred on
 * the end-effector frame origin.
 */
export function Gripper({
  pose,
  toolOffset,
  neutral,
  selected,
  onSelect,
}: {
  pose: PoseProp
  toolOffset: Vec3
  /** Frames Lab: neutral translucent tool so frame axes read clearly. */
  neutral?: boolean
  selected?: boolean
  onSelect?: () => void
}) {
  // Frames Lab: robot body must not intercept clicks/rays meant for frames.
  const disableRaycast = neutral ? NO_RAYCAST : DEFAULT_RAYCAST
  const quaternion = useMemo<[number, number, number, number]>(() => {
    const len = Math.hypot(toolOffset[0], toolOffset[1], toolOffset[2])
    const dir =
      len > 1e-6
        ? new Vector3(toolOffset[0] / len, toolOffset[1] / len, toolOffset[2] / len)
        : new Vector3(1, 0, 0)
    const q = new Quaternion().setFromUnitVectors(new Vector3(1, 0, 0), dir)
    return [q.x, q.y, q.z, q.w]
  }, [toolOffset[0], toolOffset[1], toolOffset[2]])

  return (
    <group position={pose.position} quaternion={pose.quaternion}>
      <group quaternion={quaternion}>
        {GRIPPER_PARTS.map((part, i) => (
          <mesh
            raycast={disableRaycast}
            key={i}
            position={part.position}
            onClick={(event: ThreeEvent<MouseEvent>) => {
              if (neutral || !onSelect) return
              event.stopPropagation()
              onSelect()
            }}
          >
            <boxGeometry args={part.size} />
            <meshStandardMaterial
              color={neutral ? '#a3adbd' : selected ? '#f3c8ff' : '#d96bff'}
              emissive={neutral ? '#000000' : '#d96bff'}
              emissiveIntensity={neutral ? 0 : selected ? 0.55 : 0.3}
              roughness={neutral ? 0.65 : 0.35}
              metalness={neutral ? 0.05 : 0.2}
              transparent={neutral}
              opacity={neutral ? 0.3 : 1}
              depthWrite={!neutral}
              side={neutral ? DoubleSide : FrontSide}
            />
          </mesh>
        ))}
      </group>
    </group>
  )
}
