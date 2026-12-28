import { useMemo } from 'react'
import { Quaternion, Vector3 } from 'three'
import type { Vec3 } from '../domain/math'
import type { PoseProp } from './transform'

const GRIPPER_PARTS: { position: [number, number, number]; size: [number, number, number] }[] = [
  { position: [-0.015, 0, 0], size: [0.04, 0.18, 0.06] },
  { position: [0.065, 0.07, 0], size: [0.16, 0.04, 0.06] },
  { position: [0.065, -0.07, 0], size: [0.16, 0.04, 0.06] },
]

/**
 * C-shaped parallel gripper opening along the tool axis (+local X), centred on
 * the end-effector frame origin.
 */
export function Gripper({ pose, toolOffset }: { pose: PoseProp; toolOffset: Vec3 }) {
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
          <mesh key={i} position={part.position}>
            <boxGeometry args={part.size} />
            <meshStandardMaterial
              color="#d96bff"
              emissive="#d96bff"
              emissiveIntensity={0.3}
              roughness={0.35}
              metalness={0.2}
            />
          </mesh>
        ))}
      </group>
    </group>
  )
}
