import { useMemo, useRef } from 'react'
import type { ThreeEvent } from '@react-three/fiber'
import { DoubleSide, type Group } from 'three'
import { useAppStore, type MenuTarget } from '../store'
import {
  sketchFK,
  type Joint,
  type LinkEndpoint,
  type Project,
  type SketchPose,
} from '../domain/sketch'
import {
  baseTop,
  prismaticFace,
  revoluteCap,
  revoluteSide,
  PRISMATIC_HALF_HEIGHT,
  PRISMATIC_HALF_WIDTH,
  REVOLUTE_HALF_HEIGHT,
  REVOLUTE_RADIUS,
  type SurfaceAttachment,
} from '../domain/attach'
import type { Vec3 } from '../domain/math'
import { beamBetween, toPose, type PoseProp } from './transform'

type JointMode = 'select' | 'link'

function endpointPoint(ref: LinkEndpoint, project: Project, fk: SketchPose): Vec3 | null {
  if (ref === 'base') return [0, 0, 0]
  if (ref === 'ee') return fk.eeOrigin
  const idx = project.joints.findIndex((j) => j.id === ref)
  return idx >= 0 ? fk.joints[idx].origin : null
}

function axisLabel(axis: Vec3): string {
  if (Math.abs(axis[0]) > Math.abs(axis[1]) && Math.abs(axis[0]) > Math.abs(axis[2])) {
    return axis[0] > 0 ? '+X' : '−X'
  }
  if (Math.abs(axis[1]) >= Math.abs(axis[2])) return axis[1] > 0 ? '+Y' : '−Y'
  return axis[2] > 0 ? '+Z' : '−Z'
}

type MenuOpener = (x: number, y: number, hit: SurfaceAttachment, surface: string) => void

function AxesTriad({ pose, length = 0.22 }: { pose: PoseProp; length?: number }) {
  const l = length
  return (
    <group position={pose.position} quaternion={pose.quaternion}>
      <mesh position={[l / 2, 0, 0]}>
        <boxGeometry args={[l, 0.012, 0.012]} />
        <meshBasicMaterial color="#e5484d" />
      </mesh>
      <mesh position={[0, l / 2, 0]}>
        <boxGeometry args={[0.012, l, 0.012]} />
        <meshBasicMaterial color="#46a758" />
      </mesh>
      <mesh position={[0, 0, l / 2]}>
        <boxGeometry args={[0.012, 0.012, l]} />
        <meshBasicMaterial color="#3e8bed" />
      </mesh>
    </group>
  )
}

function JointVisual({
  joint,
  pose,
  q,
  selected,
  mode,
  onSelect,
  onLinkPick,
  onMenu,
}: {
  joint: Joint
  pose: PoseProp
  q: number
  selected: boolean
  mode: JointMode
  onSelect: () => void
  onLinkPick: () => void
  onMenu: MenuOpener
}) {
  const groupRef = useRef<Group>(null)

  const localProximal = (event: ThreeEvent<MouseEvent>): Vec3 | null => {
    const g = groupRef.current
    if (!g) return null
    const v = event.point.clone()
    g.worldToLocal(v)
    return [v.x, v.y, v.z]
  }

  const plainClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation()
    if (mode === 'link') {
      onLinkPick()
      return
    }
    onSelect()
  }

  const plainContext = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation()
    event.nativeEvent.preventDefault()
    if (mode === 'link') onLinkPick()
  }

  const revoluteClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation()
    if (mode === 'link') {
      onLinkPick()
      return
    }
    onSelect()
  }

  const revoluteContext = (
    event: ThreeEvent<MouseEvent>,
    surface: 'top' | 'bottom' | 'side',
  ) => {
    event.stopPropagation()
    event.nativeEvent.preventDefault()
    if (mode === 'link') {
      onLinkPick()
      return
    }
    if (surface === 'top' || surface === 'bottom') {
      onMenu(
        event.nativeEvent.clientX,
        event.nativeEvent.clientY,
        revoluteCap(surface, q),
        surface,
      )
    } else {
      const p = localProximal(event)
      if (!p) return
      onMenu(event.nativeEvent.clientX, event.nativeEvent.clientY, revoluteSide(p, q), 'side')
    }
  }

  const prismaticClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation()
    if (mode === 'link') {
      onLinkPick()
      return
    }
    onSelect()
  }

  const prismaticContext = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation()
    event.nativeEvent.preventDefault()
    if (mode === 'link') {
      onLinkPick()
      return
    }
    const p = localProximal(event)
    if (!p) return
    const hit = prismaticFace([p[0], p[1], p[2] - q])
    onMenu(event.nativeEvent.clientX, event.nativeEvent.clientY, hit, axisLabel(hit.axis))
  }

  const emissiveIntensity = selected ? 0.35 : 0.06

  if (joint.type === 'revolute') {
    const mainColor = selected ? '#ffb066' : '#ff8a3d'
    const ringColor = selected ? '#ffe08a' : '#8f7d52'
    const ringTube = selected ? 0.018 : 0.009
    const ringEmissive = selected ? 0.3 : 0
    const tickSize: [number, number, number] = selected
      ? [0.06, 0.026, 0.026]
      : [0.04, 0.016, 0.016]
    return (
      <group ref={groupRef} position={pose.position} quaternion={pose.quaternion}>
        {/* lateral surface */}
        <mesh
          rotation={[Math.PI / 2, 0, 0]}
          onClick={revoluteClick}
          onContextMenu={(e) => revoluteContext(e, 'side')}
        >
          <cylinderGeometry
            args={[REVOLUTE_RADIUS, REVOLUTE_RADIUS, 2 * REVOLUTE_HALF_HEIGHT, 28, 1, true]}
          />
          <meshStandardMaterial
            color={mainColor}
            emissive="#ff8a3d"
            emissiveIntensity={emissiveIntensity}
            roughness={0.35}
            metalness={0.2}
            side={DoubleSide}
          />
        </mesh>
        {/* top / bottom caps */}
        <mesh
          position={[0, 0, REVOLUTE_HALF_HEIGHT]}
          onClick={revoluteClick}
          onContextMenu={(e) => revoluteContext(e, 'top')}
        >
          <circleGeometry args={[REVOLUTE_RADIUS, 28]} />
          <meshStandardMaterial
            color={mainColor}
            emissive="#ff8a3d"
            emissiveIntensity={emissiveIntensity}
            roughness={0.35}
            metalness={0.2}
            side={DoubleSide}
          />
        </mesh>
        <mesh
          position={[0, 0, -REVOLUTE_HALF_HEIGHT]}
          rotation={[Math.PI, 0, 0]}
          onClick={revoluteClick}
          onContextMenu={(e) => revoluteContext(e, 'bottom')}
        >
          <circleGeometry args={[REVOLUTE_RADIUS, 28]} />
          <meshStandardMaterial
            color={mainColor}
            emissive="#ff8a3d"
            emissiveIntensity={emissiveIntensity}
            roughness={0.35}
            metalness={0.2}
            side={DoubleSide}
          />
        </mesh>
        <group rotation={[0, 0, q]}>
          <mesh onClick={revoluteClick} onContextMenu={(e) => revoluteContext(e, 'side')}>
            <torusGeometry args={[0.145, ringTube, 12, 44]} />
            <meshStandardMaterial
              color={ringColor}
              emissive="#ffd166"
              emissiveIntensity={ringEmissive}
              roughness={0.45}
            />
          </mesh>
          <mesh
            position={[0.145, 0, 0]}
            onClick={revoluteClick}
            onContextMenu={(e) => revoluteContext(e, 'side')}
          >
            <boxGeometry args={tickSize} />
            <meshStandardMaterial color={ringColor} roughness={0.45} />
          </mesh>
        </group>
        <mesh onClick={plainClick} onContextMenu={plainContext}>
          <sphereGeometry args={[0.035, 16, 16]} />
          <meshStandardMaterial color="#c6ccd6" roughness={0.4} />
        </mesh>
      </group>
    )
  }
  return (
    <group ref={groupRef} position={pose.position} quaternion={pose.quaternion}>
      <mesh
        rotation={[Math.PI / 2, 0, 0]}
        onClick={plainClick}
        onContextMenu={plainContext}
      >
        <cylinderGeometry args={[0.024, 0.024, 0.7, 12]} />
        <meshStandardMaterial color="#6b7588" roughness={0.45} />
      </mesh>
      <group position={[0, 0, q]}>
        <mesh onClick={prismaticClick} onContextMenu={prismaticContext}>
          <boxGeometry
            args={[
              2 * PRISMATIC_HALF_WIDTH,
              2 * PRISMATIC_HALF_WIDTH,
              2 * PRISMATIC_HALF_HEIGHT,
            ]}
          />
          <meshStandardMaterial
            color={selected ? '#7fd4ff' : '#4cc2ff'}
            emissive="#4cc2ff"
            emissiveIntensity={emissiveIntensity}
            roughness={0.35}
            metalness={0.15}
          />
        </mesh>
      </group>
      <mesh onClick={plainClick} onContextMenu={plainContext}>
        <sphereGeometry args={[0.035, 16, 16]} />
        <meshStandardMaterial color="#c6ccd6" roughness={0.4} />
      </mesh>
    </group>
  )
}

function LinkBeam({
  a,
  b,
  selected,
  onSelect,
}: {
  a: Vec3
  b: Vec3
  selected: boolean
  onSelect: () => void
}) {
  const beam = beamBetween(a, b)
  if (!beam) return null
  return (
    <mesh
      position={beam.position}
      quaternion={beam.quaternion}
      onClick={(event) => {
        event.stopPropagation()
        onSelect()
      }}
    >
      <cylinderGeometry args={[selected ? 0.052 : 0.042, selected ? 0.052 : 0.042, beam.length, 20]} />
      <meshStandardMaterial
        color={selected ? '#ffd166' : '#98a2b3'}
        emissive="#ffd166"
        emissiveIntensity={selected ? 0.35 : 0}
        roughness={0.45}
        metalness={0.15}
      />
    </mesh>
  )
}

function BasePlate({
  onClick,
  onContextMenu,
}: {
  onClick: (event: ThreeEvent<MouseEvent>) => void
  onContextMenu: (event: ThreeEvent<MouseEvent>) => void
}) {
  return (
    <group position={[0, 0, -0.03]}>
      <mesh
        rotation={[Math.PI / 2, 0, 0]}
        onClick={onClick}
        onContextMenu={onContextMenu}
      >
        <cylinderGeometry args={[0.3, 0.34, 0.06, 40]} />
        <meshStandardMaterial color="#232830" roughness={0.6} metalness={0.2} />
      </mesh>
    </group>
  )
}

export function JuntoScene() {
  const project = useAppStore((s) => s.project)
  const q = useAppStore((s) => s.q)
  const selection = useAppStore((s) => s.selection)
  const linkPick = useAppStore((s) => s.linkPick)
  const selectJoint = useAppStore((s) => s.selectJoint)
  const selectLink = useAppStore((s) => s.selectLink)
  const openContextMenu = useAppStore((s) => s.openContextMenu)
  const pickLinkEndpoint = useAppStore((s) => s.pickLinkEndpoint)

  const fk = useMemo(() => sketchFK(project, q), [project, q])
  const mode: JointMode = linkPick ? 'link' : 'select'

  const openJointMenu = (index: number, joint: Joint, x: number, y: number, hit: SurfaceAttachment, surface: string) => {
    const target: MenuTarget = {
      kind: 'joint',
      label: `J${index + 1}`,
      endpoint: joint.id,
      parentIndex: index,
      offset: hit.offset,
      axis: hit.axis,
      surface,
    }
    openContextMenu({ x, y, target })
  }

  return (
    <group rotation={[-Math.PI / 2, 0, 0]}>
      {/* Floor grid on the base plane, just under the base plate */}
      <gridHelper
        args={[12, 24, '#4a5160', '#2a303b']}
        rotation={[Math.PI / 2, 0, 0]}
        position={[0, 0, -0.062]}
      />
      <BasePlate
        onClick={(event) => {
          event.stopPropagation()
          if (linkPick) pickLinkEndpoint('base')
        }}
        onContextMenu={(event) => {
          event.stopPropagation()
          event.nativeEvent.preventDefault()
          if (linkPick) {
            pickLinkEndpoint('base')
            return
          }
          const base = baseTop()
          openContextMenu({
            x: event.nativeEvent.clientX,
            y: event.nativeEvent.clientY,
            target: {
              kind: 'base',
              label: 'Base',
              endpoint: 'base',
              parentIndex: -1,
              offset: base.offset,
              axis: base.axis,
              surface: 'top',
            },
          })
        }}
      />
      <AxesTriad pose={toPose([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])} length={0.3} />

      {project.links.map((link) => {
        const a = endpointPoint(link.from, project, fk)
        const b = endpointPoint(link.to, project, fk)
        if (!a || !b) return null
        return (
          <LinkBeam
            key={link.id}
            a={a}
            b={b}
            selected={selection?.kind === 'link' && selection.id === link.id}
            onSelect={() => {
              if (!linkPick) selectLink(link.id)
            }}
          />
        )
      })}

      {project.joints.map((joint, index) => {
        const pose = fk.joints[index]
        return (
          <JointVisual
            key={joint.id}
            joint={joint}
            pose={toPose(pose.proximal)}
            q={q[joint.id] ?? 0}
            selected={selection?.kind === 'joint' && selection.id === joint.id}
            mode={mode}
            onSelect={() => selectJoint(joint.id)}
            onLinkPick={() => pickLinkEndpoint(joint.id)}
            onMenu={(x, y, hit, surface) => openJointMenu(index, joint, x, y, hit, surface)}
          />
        )
      })}

      <mesh
        position={fk.eeOrigin}
        onClick={(event) => {
          event.stopPropagation()
          if (linkPick) pickLinkEndpoint('ee')
        }}
        onContextMenu={(event) => {
          event.stopPropagation()
          event.nativeEvent.preventDefault()
          if (linkPick) {
            pickLinkEndpoint('ee')
            return
          }
          openContextMenu({
            x: event.nativeEvent.clientX,
            y: event.nativeEvent.clientY,
            target: { kind: 'ee', label: 'End effector', endpoint: 'ee' },
          })
        }}
      >
        <sphereGeometry args={[0.055, 20, 20]} />
        <meshStandardMaterial
          color="#22d3ee"
          emissive="#22d3ee"
          emissiveIntensity={0.45}
          roughness={0.3}
        />
      </mesh>
      <AxesTriad pose={toPose(fk.ee)} length={0.18} />
    </group>
  )
}
