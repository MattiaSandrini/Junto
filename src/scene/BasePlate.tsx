import { useState } from 'react'
import type { ThreeEvent } from '@react-three/fiber'
import { DoubleSide } from 'three'
import { HIGHLIGHT } from './helpers'

export function BasePlate({
  activeSurface,
  onClick,
  onContextMenu,
}: {
  activeSurface: string | null
  onClick: (event: ThreeEvent<MouseEvent>) => void
  onContextMenu: (event: ThreeEvent<MouseEvent>) => void
}) {
  const [hover, setHover] = useState(false)
  const lit = activeSurface === 'top' || hover
  return (
    <group>
      <mesh
        position={[0, 0, -0.03]}
        rotation={[Math.PI / 2, 0, 0]}
        onClick={onClick}
        onContextMenu={onContextMenu}
      >
        <cylinderGeometry args={[0.3, 0.34, 0.06, 40, 1, true]} />
        <meshStandardMaterial color="#232830" roughness={0.6} metalness={0.2} side={DoubleSide} />
      </mesh>
      <mesh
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
          color={lit ? HIGHLIGHT : '#232830'}
          emissive={HIGHLIGHT}
          emissiveIntensity={lit ? 0.45 : 0}
          roughness={0.6}
          metalness={0.2}
          side={DoubleSide}
        />
      </mesh>
      <mesh position={[0, 0, -0.06]} rotation={[Math.PI, 0, 0]} onClick={onClick}>
        <circleGeometry args={[0.34, 40]} />
        <meshStandardMaterial color="#1b1f26" roughness={0.6} metalness={0.2} side={DoubleSide} />
      </mesh>
    </group>
  )
}
