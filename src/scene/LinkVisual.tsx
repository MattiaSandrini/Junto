import { useRef, useState } from 'react'
import type { ThreeEvent } from '@react-three/fiber'
import { DoubleSide, Mesh, type Group } from 'three'
import type { Link } from '../domain/sketch'
import {
  linkEndSurface,
  linkSideSurface,
  LINK_RADIUS,
  type SurfaceAttachment,
} from '../domain/attach'
import {
  alignZToAxis,
  mul,
  normalize,
  transformDirection,
  transformPoint,
  translation,
  type Mat4,
  type Vec3,
} from '../domain/math'
import { HIGHLIGHT, localPoint, type MenuOpener } from './helpers'
import type { PoseProp } from './transform'

/** Default mesh raycast, restored when leaving Frames Lab. */
const DEFAULT_RAYCAST = Mesh.prototype.raycast
const NO_RAYCAST = () => null

export function LinkVisual({
  link,
  pose,
  selected,
  neutral,
  activeSurface,
  onSelect,
  onMenu,
}: {
  link: Link
  pose: PoseProp
  selected: boolean
  /** Frames Lab: neutral translucent body so frame axes read clearly. */
  neutral?: boolean
  activeSurface: string | null
  onSelect: () => void
  onMenu: MenuOpener
}) {
  const groupRef = useRef<Group>(null)
  // Frames Lab: robot body must not intercept clicks/rays meant for frames.
  const disableRaycast = neutral ? NO_RAYCAST : DEFAULT_RAYCAST
  const [hover, setHover] = useState<string | null>(null)
  const len = link.length
  const rel: Mat4 = mul(
    translation(link.offset[0], link.offset[1], link.offset[2]),
    alignZToAxis(link.axis),
  )

  const convert = (local: { point: Vec3; normal: Vec3 }): SurfaceAttachment => ({
    offset: transformPoint(rel, local.point),
    axis: normalize(transformDirection(rel, local.normal)),
  })

  const click = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation()
    onSelect()
  }

  const contextEnd = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation()
    event.nativeEvent.preventDefault()
    const hit = convert(linkEndSurface(len))
    onMenu(event.nativeEvent.clientX, event.nativeEvent.clientY, hit, 'end')
  }

  const contextSide = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation()
    event.nativeEvent.preventDefault()
    const p = localPoint(groupRef.current, event.point)
    if (!p) return
    const hit = convert(linkSideSurface(p, len))
    onMenu(event.nativeEvent.clientX, event.nativeEvent.clientY, hit, 'side')
  }

  const litSide = activeSurface === 'side' || hover === 'side'
  const litEnd = activeSurface === 'end' || hover === 'end'
  const baseColor = neutral ? '#a3adbd' : selected ? '#ffd166' : '#98a2b3'
  const colorFor = (lit: boolean) => (neutral ? '#a3adbd' : lit ? HIGHLIGHT : baseColor)
  const glow = (lit: boolean) => (neutral ? 0 : lit ? 0.6 : selected ? 0.35 : 0)

  return (
    <group ref={groupRef} position={pose.position} quaternion={pose.quaternion}>
      <mesh raycast={disableRaycast}
        rotation={[Math.PI / 2, 0, 0]}
        position={[0, 0, len / 2]}
        onClick={click}
        onContextMenu={contextSide}
        onPointerOver={(e) => {
          e.stopPropagation()
          setHover('side')
        }}
        onPointerOut={() => setHover(null)}
      >
        <cylinderGeometry args={[LINK_RADIUS, LINK_RADIUS, len, 20, 1, true]} />
        <meshStandardMaterial
          color={colorFor(litSide)}
          emissive={neutral ? '#000000' : litSide ? HIGHLIGHT : '#ffd166'}
          emissiveIntensity={glow(litSide)}
          roughness={neutral ? 0.65 : 0.45}
          metalness={neutral ? 0.05 : 0.15}
          transparent={neutral}
          opacity={neutral ? 0.3 : 1}
          depthWrite={!neutral}
          side={DoubleSide}
        />
      </mesh>
      {/* far end face (attach surface) */}
      <mesh raycast={disableRaycast}
        position={[0, 0, len]}
        onClick={click}
        onContextMenu={contextEnd}
        onPointerOver={(e) => {
          e.stopPropagation()
          setHover('end')
        }}
        onPointerOut={() => setHover(null)}
      >
        <circleGeometry args={[LINK_RADIUS, 20]} />
        <meshStandardMaterial
          color={colorFor(litEnd)}
          emissive={neutral ? '#000000' : litEnd ? HIGHLIGHT : '#ffd166'}
          emissiveIntensity={glow(litEnd)}
          roughness={neutral ? 0.65 : 0.45}
          metalness={neutral ? 0.05 : 0.15}
          transparent={neutral}
          opacity={neutral ? 0.3 : 1}
          depthWrite={!neutral}
          side={DoubleSide}
        />
      </mesh>
      {/* base face, glued to the support */}
      <mesh raycast={disableRaycast} position={[0, 0, 0]} rotation={[Math.PI, 0, 0]} onClick={click}>
        <circleGeometry args={[LINK_RADIUS, 20]} />
        <meshStandardMaterial
          color={baseColor}
          emissive={neutral ? '#000000' : '#ffd166'}
          emissiveIntensity={neutral ? 0 : selected ? 0.35 : 0}
          roughness={neutral ? 0.65 : 0.45}
          metalness={neutral ? 0.05 : 0.15}
          transparent={neutral}
          opacity={neutral ? 0.3 : 1}
          depthWrite={!neutral}
          side={DoubleSide}
        />
      </mesh>
    </group>
  )
}
