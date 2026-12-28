import { useState } from 'react'
import type { ThreeEvent } from '@react-three/fiber'
import { DoubleSide, Mesh } from 'three'
import { HIGHLIGHT } from './helpers'

/** Default mesh raycast, restored when leaving Frames Lab. */
const DEFAULT_RAYCAST = Mesh.prototype.raycast
const NO_RAYCAST = () => null

export function BasePlate({
  activeSurface,
  neutral,
  onClick,
  onContextMenu,
}: {
  activeSurface: string | null
  /** Frames Lab: neutral translucent body so frame axes read clearly. */
  neutral?: boolean
  onClick: (event: ThreeEvent<MouseEvent>) => void
  onContextMenu: (event: ThreeEvent<MouseEvent>) => void
}) {
  const [hover, setHover] = useState(false)
  // Frames Lab: robot body must not intercept clicks/rays meant for frames.
  const disableRaycast = neutral ? NO_RAYCAST : DEFAULT_RAYCAST
  const lit = !neutral && (activeSurface === 'top' || hover)
  return (
    <group>
      <mesh raycast={disableRaycast}
        position={[0, 0, -0.03]}
        rotation={[Math.PI / 2, 0, 0]}
        onClick={onClick}
        onContextMenu={onContextMenu}
      >
        <cylinderGeometry args={[0.3, 0.34, 0.06, 40, 1, true]} />
        <meshStandardMaterial
          color={neutral ? '#465060' : '#232830'}
          roughness={neutral ? 0.7 : 0.6}
          metalness={neutral ? 0.05 : 0.2}
          transparent={neutral}
          opacity={neutral ? 0.3 : 1}
          depthWrite={!neutral}
          side={DoubleSide}
        />
      </mesh>
      <mesh raycast={disableRaycast}
        position={[0, 0, 0]}
        onClick={onClick}
        onContextMenu={onContextMenu}
        onPointerOver={(e) => {
          e.stopPropagation()
          setHover(true)
        }}
        onPointerOut={() => setHover(false)}
      >
        <circleGeometry args={[0.3, 40]} />
        <meshStandardMaterial
          color={neutral ? '#465060' : lit ? HIGHLIGHT : '#232830'}
          emissive={neutral ? '#000000' : HIGHLIGHT}
          emissiveIntensity={neutral ? 0 : lit ? 0.45 : 0}
          roughness={neutral ? 0.7 : 0.6}
          metalness={neutral ? 0.05 : 0.2}
          transparent={neutral}
          opacity={neutral ? 0.28 : 1}
          depthWrite={!neutral}
          side={DoubleSide}
        />
      </mesh>
      <mesh raycast={disableRaycast} position={[0, 0, -0.06]} rotation={[Math.PI, 0, 0]} onClick={onClick}>
        <circleGeometry args={[0.34, 40]} />
        <meshStandardMaterial
          color={neutral ? '#465060' : '#1b1f26'}
          roughness={neutral ? 0.7 : 0.6}
          metalness={neutral ? 0.05 : 0.2}
          transparent={neutral}
          opacity={neutral ? 0.26 : 1}
          depthWrite={!neutral}
          side={DoubleSide}
        />
      </mesh>
    </group>
  )
}
