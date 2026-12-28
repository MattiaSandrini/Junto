import { useRef, useState } from 'react'
import type { ThreeEvent } from '@react-three/fiber'
import { DoubleSide, type Group } from 'three'
import type { Joint } from '../domain/sketch'
import {
  prismaticFace,
  revoluteCap,
  revoluteSide,
  PRISMATIC_HALF_HEIGHT,
  PRISMATIC_HALF_WIDTH,
  PRISMATIC_RAIL_HALF,
  REVOLUTE_HALF_HEIGHT,
  REVOLUTE_RADIUS,
} from '../domain/attach'
import type { Vec3 } from '../domain/math'
import { axisLabel, HIGHLIGHT, localPoint, type MenuOpener } from './helpers'
import type { PoseProp } from './transform'

const PRISMATIC_FACES = ['+X', '−X', '+Y', '−Y', '+Z', '−Z'] as const
const RAIL_RADIUS = 0.024
const RAIL_END_RADIUS = 0.05
const JOINT_HANDLE_RADIUS = 0.035

export function JointVisual({
  joint,
  pose,
  q,
  selected,
  activeSurface,
  onSelect,
  onMenu,
  onRailMenu,
}: {
  joint: Joint
  pose: PoseProp
  q: number
  selected: boolean
  activeSurface: string | null
  onSelect: () => void
  onMenu: MenuOpener
  onRailMenu: (x: number, y: number, sign: 1 | -1) => void
}) {
  const groupRef = useRef<Group>(null)
  const [hover, setHover] = useState<string | null>(null)

  const enter = (surface: string) => (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation()
    setHover(surface)
  }
  const leave = () => setHover(null)
  const isLit = (surface: string) => activeSurface === surface || hover === surface
  const emissiveIntensity = selected ? 0.28 : 0.06

  const stopClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation()
    onSelect()
  }
  const stopContext = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation()
    event.nativeEvent.preventDefault()
  }

  const revoluteContext = (
    event: ThreeEvent<MouseEvent>,
    surface: 'top' | 'bottom' | 'side',
  ) => {
    event.stopPropagation()
    event.nativeEvent.preventDefault()
    if (surface === 'top' || surface === 'bottom') {
      onMenu(
        event.nativeEvent.clientX,
        event.nativeEvent.clientY,
        revoluteCap(surface, q),
        surface,
      )
      return
    }
    const p = localPoint(groupRef.current, event.point)
    if (!p) return
    onMenu(event.nativeEvent.clientX, event.nativeEvent.clientY, revoluteSide(p, q), 'side')
  }

  const prismaticContext = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation()
    event.nativeEvent.preventDefault()
    const p = localPoint(groupRef.current, event.point)
    if (!p) return
    // The block is fixed at the joint mount; child attachments are expressed
    // in the sliding (distal) frame, so subtract the current extension q.
    const hit = prismaticFace(p)
    const attachment = {
      offset: [hit.offset[0], hit.offset[1], hit.offset[2] - q] as Vec3,
      axis: hit.axis,
    }
    onMenu(
      event.nativeEvent.clientX,
      event.nativeEvent.clientY,
      attachment,
      axisLabel(hit.axis),
    )
  }

  const prismaticHover = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation()
    const p = localPoint(groupRef.current, event.point)
    if (!p) return
    const label = axisLabel(prismaticFace(p).axis)
    setHover((prev) => (prev === label ? prev : label))
  }

  if (joint.type === 'revolute') {
    const mainColor = selected ? '#ffb066' : '#ff8a3d'

    const faceProps = (surface: string) => {
      const lit = isLit(surface)
      return {
        color: lit ? HIGHLIGHT : mainColor,
        emissive: lit ? HIGHLIGHT : '#ff8a3d',
        emissiveIntensity: lit ? 0.6 : emissiveIntensity,
        roughness: 0.35,
        metalness: 0.2,
      }
    }

    return (
      <group ref={groupRef} position={pose.position} quaternion={pose.quaternion}>
        <mesh
          rotation={[Math.PI / 2, 0, 0]}
          onClick={stopClick}
          onContextMenu={(e) => revoluteContext(e, 'side')}
          onPointerOver={enter('side')}
          onPointerOut={leave}
        >
          <cylinderGeometry
            args={[REVOLUTE_RADIUS, REVOLUTE_RADIUS, 2 * REVOLUTE_HALF_HEIGHT, 28, 1, true]}
          />
          <meshStandardMaterial {...faceProps('side')} side={DoubleSide} />
        </mesh>
        <mesh
          position={[0, 0, REVOLUTE_HALF_HEIGHT]}
          onClick={stopClick}
          onContextMenu={(e) => revoluteContext(e, 'top')}
          onPointerOver={enter('top')}
          onPointerOut={leave}
        >
          <circleGeometry args={[REVOLUTE_RADIUS, 28]} />
          <meshStandardMaterial {...faceProps('top')} side={DoubleSide} />
        </mesh>
        <mesh
          position={[0, 0, -REVOLUTE_HALF_HEIGHT]}
          rotation={[Math.PI, 0, 0]}
          onClick={stopClick}
          onContextMenu={(e) => revoluteContext(e, 'bottom')}
          onPointerOver={enter('bottom')}
          onPointerOut={leave}
        >
          <circleGeometry args={[REVOLUTE_RADIUS, 28]} />
          <meshStandardMaterial {...faceProps('bottom')} side={DoubleSide} />
        </mesh>
        <mesh onClick={stopClick} onContextMenu={stopContext}>
          <sphereGeometry args={[JOINT_HANDLE_RADIUS, 16, 16]} />
          <meshStandardMaterial color="#c6ccd6" roughness={0.4} />
        </mesh>
      </group>
    )
  }

  const blockColor = selected ? '#7fd4ff' : '#4cc2ff'
  return (
    <group ref={groupRef} position={pose.position} quaternion={pose.quaternion}>
      {/* sliding axis/rail moves with the joint variable q; the block stays fixed */}
      <group position={[0, 0, q]}>
        <mesh
          rotation={[Math.PI / 2, 0, 0]}
          onClick={stopClick}
          onContextMenu={stopContext}
          onPointerOver={leave}
        >
          <cylinderGeometry args={[RAIL_RADIUS, RAIL_RADIUS, 2 * PRISMATIC_RAIL_HALF, 12, 1, true]} />
          <meshStandardMaterial color="#6b7588" roughness={0.45} side={DoubleSide} />
        </mesh>
        {([1, -1] as const).map((sign) => {
          const label = sign > 0 ? 'rail +Z' : 'rail −Z'
          const lit = isLit(label)
          return (
            <mesh
              key={label}
              position={[0, 0, sign * PRISMATIC_RAIL_HALF]}
              rotation={sign > 0 ? [0, 0, 0] : [Math.PI, 0, 0]}
              onClick={stopClick}
              onContextMenu={(e) => {
                e.stopPropagation()
                e.nativeEvent.preventDefault()
                onRailMenu(e.nativeEvent.clientX, e.nativeEvent.clientY, sign)
              }}
              onPointerOver={enter(label)}
              onPointerOut={leave}
            >
              <circleGeometry args={[RAIL_END_RADIUS, 20]} />
              <meshStandardMaterial
                color={lit ? HIGHLIGHT : '#8a93a6'}
                emissive={HIGHLIGHT}
                emissiveIntensity={lit ? 0.6 : 0}
                roughness={0.45}
                metalness={0.2}
                side={DoubleSide}
              />
            </mesh>
          )
        })}
      </group>
      <mesh
        onClick={stopClick}
        onContextMenu={prismaticContext}
        onPointerMove={prismaticHover}
        onPointerOut={leave}
      >
        <boxGeometry
          args={[
            2 * PRISMATIC_HALF_WIDTH,
            2 * PRISMATIC_HALF_WIDTH,
            2 * PRISMATIC_HALF_HEIGHT,
          ]}
        />
        {PRISMATIC_FACES.map((face, index) => {
          const lit = isLit(face)
          return (
            <meshStandardMaterial
              key={face}
              attach={`material-${index}`}
              color={lit ? HIGHLIGHT : blockColor}
              emissive={lit ? HIGHLIGHT : '#4cc2ff'}
              emissiveIntensity={lit ? 0.6 : emissiveIntensity}
              roughness={0.35}
              metalness={0.15}
            />
          )
        })}
      </mesh>
      <mesh onClick={stopClick} onContextMenu={stopContext}>
        <sphereGeometry args={[JOINT_HANDLE_RADIUS, 16, 16]} />
        <meshStandardMaterial color="#c6ccd6" roughness={0.4} />
      </mesh>
    </group>
  )
}
