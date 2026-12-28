import { useRef, useState } from 'react'
import type { ThreeEvent } from '@react-three/fiber'
import { DoubleSide, FrontSide, type Group } from 'three'
import type { Joint } from '../domain/sketch'
import { DEFAULT_RAYCAST, NO_RAYCAST } from './raycast'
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
/** Curved arrow on the revolute cylinder: positive rotation about +z (right-hand rule). */
const ROTATION_ARROW_RADIUS = REVOLUTE_RADIUS + 0.026
const ROTATION_ARROW_START = -Math.PI * 0.75
const ROTATION_ARROW_ARC = Math.PI * 1.5
const ROTATION_ARROW_END = ROTATION_ARROW_START + ROTATION_ARROW_ARC
const ROTATION_ARROW_Z = REVOLUTE_HALF_HEIGHT + 0.012
const ROTATION_ARROW_COLOR = '#1c241f'

const NEUTRAL = {
  color: '#8b9a90',
  emissive: '#000000',
  emissiveIntensity: 0,
  roughness: 0.7,
  metalness: 0.05,
  transparent: true,
  opacity: 0.36,
  depthWrite: false,
} as const

export function JointVisual({
  joint,
  pose,
  q,
  selected,
  neutral,
  activeSurface,
  onSelect,
  onMenu,
  onRailMenu,
}: {
  joint: Joint
  pose: PoseProp
  q: number
  selected: boolean
  /** Frames Lab: neutral translucent body so frame axes read clearly. */
  neutral?: boolean
  activeSurface: string | null
  onSelect: () => void
  onMenu: MenuOpener
  onRailMenu: (x: number, y: number, sign: 1 | -1) => void
}) {
  const groupRef = useRef<Group>(null)
  // Frames Lab: robot body must not intercept clicks/rays meant for frames.
  const disableRaycast = neutral ? NO_RAYCAST : DEFAULT_RAYCAST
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
    const mainColor = selected ? '#ff8a4d' : '#f2571d'
    const arrowColor = neutral ? '#7b887e' : selected ? '#2547e8' : ROTATION_ARROW_COLOR

    const faceProps = (surface: string) => {
      if (neutral) return { ...NEUTRAL }
      const lit = isLit(surface)
      return {
        color: lit ? HIGHLIGHT : mainColor,
        emissive: lit ? HIGHLIGHT : '#f2571d',
        emissiveIntensity: lit ? 0.6 : emissiveIntensity,
        roughness: 0.35,
        metalness: 0.2,
        transparent: false,
        opacity: 1,
        depthWrite: true,
      }
    }

    return (
      <group ref={groupRef} position={pose.position} quaternion={pose.quaternion}>
        {selected && !neutral && (
          <mesh raycast={NO_RAYCAST}>
            <torusGeometry args={[REVOLUTE_RADIUS + 0.058, 0.013, 8, 48]} />
            <meshBasicMaterial color="#2547e8" toneMapped={false} />
          </mesh>
        )}
        <mesh raycast={disableRaycast}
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
        <mesh raycast={disableRaycast}
          position={[0, 0, REVOLUTE_HALF_HEIGHT]}
          onClick={stopClick}
          onContextMenu={(e) => revoluteContext(e, 'top')}
          onPointerOver={enter('top')}
          onPointerOut={leave}
        >
          <circleGeometry args={[REVOLUTE_RADIUS, 28]} />
          <meshStandardMaterial {...faceProps('top')} side={DoubleSide} />
        </mesh>
        <mesh raycast={disableRaycast}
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
        <mesh raycast={disableRaycast} onClick={stopClick} onContextMenu={stopContext}>
          <sphereGeometry args={[JOINT_HANDLE_RADIUS, 16, 16]} />
          <meshStandardMaterial
            color={neutral ? '#93a096' : '#f1f4ee'}
            roughness={0.4}
            transparent={neutral}
            opacity={neutral ? 0.4 : 1}
            depthWrite={!neutral}
          />
        </mesh>
        <group position={[0, 0, ROTATION_ARROW_Z]}>
          <mesh raycast={NO_RAYCAST} rotation={[0, 0, ROTATION_ARROW_START]}>
            <torusGeometry
              args={[ROTATION_ARROW_RADIUS, 0.011, 8, 48, ROTATION_ARROW_ARC]}
            />
            <meshBasicMaterial
              color={arrowColor}
              transparent={neutral}
              opacity={neutral ? 0.8 : 1}
              depthWrite={!neutral}
              toneMapped={false}
            />
          </mesh>
          <mesh
            raycast={NO_RAYCAST}
            position={[
              ROTATION_ARROW_RADIUS * Math.cos(ROTATION_ARROW_END),
              ROTATION_ARROW_RADIUS * Math.sin(ROTATION_ARROW_END),
              0,
            ]}
            rotation={[0, 0, ROTATION_ARROW_END]}
          >
            <coneGeometry args={[0.028, 0.065, 12]} />
            <meshBasicMaterial
              color={arrowColor}
              transparent={neutral}
              opacity={neutral ? 0.8 : 1}
              depthWrite={!neutral}
              toneMapped={false}
            />
          </mesh>
        </group>
      </group>
    )
  }

  const blockColor = selected ? '#ff8a4d' : '#f2571d'
  return (
    <group ref={groupRef} position={pose.position} quaternion={pose.quaternion}>
      {selected && !neutral && (
        <mesh raycast={NO_RAYCAST}>
          <torusGeometry args={[PRISMATIC_HALF_WIDTH * 2.5, 0.013, 8, 36]} />
          <meshBasicMaterial color="#2547e8" toneMapped={false} />
        </mesh>
      )}
      {/* sliding axis/rail moves with the joint variable q; the block stays fixed */}
      <group position={[0, 0, q]}>
        <mesh raycast={disableRaycast}
          rotation={[Math.PI / 2, 0, 0]}
          onClick={stopClick}
          onContextMenu={stopContext}
          onPointerOver={leave}
        >
          <cylinderGeometry args={[RAIL_RADIUS, RAIL_RADIUS, 2 * PRISMATIC_RAIL_HALF, 12, 1, true]} />
          <meshStandardMaterial
            {...(neutral
              ? NEUTRAL
              : {
                  color: '#7a887e',
                  roughness: 0.45,
                  transparent: false,
                  opacity: 1,
                  depthWrite: true,
                })}
            side={DoubleSide}
          />
        </mesh>
        {([1, -1] as const).map((sign) => {
          const label = sign > 0 ? 'rail +Z' : 'rail −Z'
          const lit = isLit(label)
          return (
            <mesh raycast={disableRaycast}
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
                color={neutral ? NEUTRAL.color : lit ? HIGHLIGHT : '#a3aea5'}
                emissive={neutral ? '#000000' : HIGHLIGHT}
                emissiveIntensity={neutral ? 0 : lit ? 0.6 : 0}
                roughness={neutral ? NEUTRAL.roughness : 0.45}
                metalness={neutral ? NEUTRAL.metalness : 0.2}
                transparent={neutral}
                opacity={neutral ? NEUTRAL.opacity : 1}
                depthWrite={!neutral}
                side={DoubleSide}
              />
            </mesh>
          )
        })}
      </group>
      <mesh raycast={disableRaycast}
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
              color={neutral ? NEUTRAL.color : lit ? HIGHLIGHT : blockColor}
              emissive={neutral ? '#000000' : lit ? HIGHLIGHT : '#f2571d'}
              emissiveIntensity={neutral ? 0 : lit ? 0.6 : emissiveIntensity}
              roughness={neutral ? NEUTRAL.roughness : 0.35}
              metalness={neutral ? NEUTRAL.metalness : 0.15}
              transparent={neutral}
              opacity={neutral ? NEUTRAL.opacity : 1}
              depthWrite={!neutral}
              side={neutral ? DoubleSide : FrontSide}
            />
          )
        })}
      </mesh>
      <mesh raycast={disableRaycast} onClick={stopClick} onContextMenu={stopContext}>
        <sphereGeometry args={[JOINT_HANDLE_RADIUS, 16, 16]} />
        <meshStandardMaterial
          color={neutral ? '#93a096' : '#f1f4ee'}
          roughness={0.4}
          transparent={neutral}
          opacity={neutral ? 0.4 : 1}
          depthWrite={!neutral}
        />
      </mesh>
    </group>
  )
}
