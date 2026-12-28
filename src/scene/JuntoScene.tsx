import { useMemo, useRef } from 'react'
import type { ThreeEvent } from '@react-three/fiber'
import { DoubleSide, type Group } from 'three'
import { useAppStore, usePreviewProject } from '../store'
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
} from '../domain/attach'
import type { Vec3 } from '../domain/math'
import { beamBetween, toPose, type PoseProp } from './transform'

type JointMode = 'select' | 'place' | 'link'

export interface PlaceHit {
  offset: Vec3
  axis: Vec3
  source: string
}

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
  index,
  pose,
  q,
  selected,
  isDraft,
  mode,
  onSelect,
  onPlace,
  onLinkPick,
}: {
  joint: Joint
  index: number
  pose: PoseProp
  q: number
  selected: boolean
  isDraft: boolean
  mode: JointMode
  onSelect: () => void
  onPlace?: (hit: PlaceHit) => void
  onLinkPick?: () => void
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
      if (!isDraft) onLinkPick?.()
      return
    }
    if (mode === 'select' && !isDraft) onSelect()
  }

  const revoluteClick = (
    event: ThreeEvent<MouseEvent>,
    surface: 'top' | 'bottom' | 'side',
  ) => {
    event.stopPropagation()
    if (mode === 'link') {
      if (!isDraft) onLinkPick?.()
      return
    }
    if (mode === 'place') {
      if (isDraft) return
      const label = `J${index + 1}`
      if (surface === 'top' || surface === 'bottom') {
        onPlace?.({ ...revoluteCap(surface, q), source: `${label} · ${surface}` })
      } else {
        const p = localProximal(event)
        if (!p) return
        onPlace?.({ ...revoluteSide(p, q), source: `${label} · side` })
      }
      return
    }
    if (!isDraft) onSelect()
  }

  const prismaticClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation()
    if (mode === 'link') {
      if (!isDraft) onLinkPick?.()
      return
    }
    if (mode === 'place') {
      if (isDraft) return
      const p = localProximal(event)
      if (!p) return
      const hit = prismaticFace([p[0], p[1], p[2] - q])
      onPlace?.({ ...hit, source: `J${index + 1} · ${axisLabel(hit.axis)}` })
      return
    }
    if (!isDraft) onSelect()
  }

  const emissiveIntensity = isDraft ? 0.45 : selected ? 0.35 : 0.06

  if (joint.type === 'revolute') {
    const mainColor = isDraft ? '#a3e635' : selected ? '#ffb066' : '#ff8a3d'
    const ringColor = isDraft ? '#d9f99d' : selected ? '#ffe08a' : '#8f7d52'
    const ringTube = isDraft ? 0.016 : selected ? 0.018 : 0.009
    const ringEmissive = isDraft ? 0.35 : selected ? 0.3 : 0
    const tickSize: [number, number, number] = isDraft
      ? [0.065, 0.03, 0.03]
      : selected
        ? [0.06, 0.026, 0.026]
        : [0.04, 0.016, 0.016]
    return (
      <group ref={groupRef} position={pose.position} quaternion={pose.quaternion}>
        {/* lateral surface */}
        <mesh rotation={[Math.PI / 2, 0, 0]} onClick={(e) => revoluteClick(e, 'side')}>
          <cylinderGeometry
            args={[REVOLUTE_RADIUS, REVOLUTE_RADIUS, 2 * REVOLUTE_HALF_HEIGHT, 28, 1, true]}
          />
          <meshStandardMaterial
            color={mainColor}
            emissive={isDraft ? '#a3e635' : '#ff8a3d'}
            emissiveIntensity={emissiveIntensity}
            roughness={0.35}
            metalness={0.2}
            side={DoubleSide}
          />
        </mesh>
        {/* top / bottom caps */}
        <mesh
          position={[0, 0, REVOLUTE_HALF_HEIGHT]}
          onClick={(e) => revoluteClick(e, 'top')}
        >
          <circleGeometry args={[REVOLUTE_RADIUS, 28]} />
          <meshStandardMaterial
            color={mainColor}
            emissive={isDraft ? '#a3e635' : '#ff8a3d'}
            emissiveIntensity={emissiveIntensity}
            roughness={0.35}
            metalness={0.2}
            side={DoubleSide}
          />
        </mesh>
        <mesh
          position={[0, 0, -REVOLUTE_HALF_HEIGHT]}
          rotation={[Math.PI, 0, 0]}
          onClick={(e) => revoluteClick(e, 'bottom')}
        >
          <circleGeometry args={[REVOLUTE_RADIUS, 28]} />
          <meshStandardMaterial
            color={mainColor}
            emissive={isDraft ? '#a3e635' : '#ff8a3d'}
            emissiveIntensity={emissiveIntensity}
            roughness={0.35}
            metalness={0.2}
            side={DoubleSide}
          />
        </mesh>
        <group rotation={[0, 0, q]}>
          <mesh onClick={(e) => revoluteClick(e, 'side')}>
            <torusGeometry args={[0.145, ringTube, 12, 44]} />
            <meshStandardMaterial
              color={ringColor}
              emissive={isDraft ? '#a3e635' : '#ffd166'}
              emissiveIntensity={ringEmissive}
              roughness={0.45}
            />
          </mesh>
          <mesh position={[0.145, 0, 0]} onClick={(e) => revoluteClick(e, 'side')}>
            <boxGeometry args={tickSize} />
            <meshStandardMaterial color={ringColor} roughness={0.45} />
          </mesh>
        </group>
        <mesh onClick={plainClick}>
          <sphereGeometry args={[0.035, 16, 16]} />
          <meshStandardMaterial color="#c6ccd6" roughness={0.4} />
        </mesh>
      </group>
    )
  }
  return (
    <group ref={groupRef} position={pose.position} quaternion={pose.quaternion}>
      <mesh rotation={[Math.PI / 2, 0, 0]} onClick={plainClick}>
        <cylinderGeometry args={[0.024, 0.024, 0.7, 12]} />
        <meshStandardMaterial color="#6b7588" roughness={0.45} />
      </mesh>
      <group position={[0, 0, q]}>
        <mesh onClick={prismaticClick}>
          <boxGeometry
            args={[
              2 * PRISMATIC_HALF_WIDTH,
              2 * PRISMATIC_HALF_WIDTH,
              2 * PRISMATIC_HALF_HEIGHT,
            ]}
          />
          <meshStandardMaterial
            color={isDraft ? '#a3e635' : selected ? '#7fd4ff' : '#4cc2ff'}
            emissive={isDraft ? '#a3e635' : '#4cc2ff'}
            emissiveIntensity={emissiveIntensity}
            roughness={0.35}
            metalness={0.15}
          />
        </mesh>
      </group>
      <mesh onClick={plainClick}>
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

function BasePlate({ onClick }: { onClick: (event: ThreeEvent<MouseEvent>) => void }) {
  return (
    <group position={[0, 0, -0.03]}>
      <mesh rotation={[Math.PI / 2, 0, 0]} onClick={onClick}>
        <cylinderGeometry args={[0.3, 0.34, 0.06, 40]} />
        <meshStandardMaterial color="#232830" roughness={0.6} metalness={0.2} />
      </mesh>
    </group>
  )
}

export function JuntoScene() {
  const q = useAppStore((s) => s.q)
  const selection = useAppStore((s) => s.selection)
  const placement = useAppStore((s) => s.placement)
  const linkPickState = useAppStore((s) => s.linkPickState)
  const selectJoint = useAppStore((s) => s.selectJoint)
  const selectLink = useAppStore((s) => s.selectLink)
  const setDraftFromSurface = useAppStore((s) => s.setDraftFromSurface)
  const pickLinkEndpoint = useAppStore((s) => s.pickLinkEndpoint)
  const preview = usePreviewProject()

  const fk = useMemo(() => sketchFK(preview.project, q), [preview.project, q])
  const joints = preview.project.joints
  const links = preview.project.links
  const mode: JointMode = placement ? 'place' : linkPickState ? 'link' : 'select'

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
          if (placement) {
            setDraftFromSurface({ ...baseTop(), parentIndex: -1, source: 'Base top' })
          } else if (linkPickState) {
            pickLinkEndpoint('base')
          }
        }}
      />
      <AxesTriad pose={toPose([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])} length={0.3} />

      {links.map((link) => {
        const a = endpointPoint(link.from, preview.project, fk)
        const b = endpointPoint(link.to, preview.project, fk)
        if (!a || !b) return null
        return (
          <LinkBeam
            key={link.id}
            a={a}
            b={b}
            selected={selection?.kind === 'link' && selection.id === link.id}
            onSelect={() => {
              if (!placement && !linkPickState) selectLink(link.id)
            }}
          />
        )
      })}

      {joints.map((joint, index) => {
        const pose = fk.joints[index]
        const isDraft = joint.id === preview.draftId
        return (
          <JointVisual
            key={joint.id}
            joint={joint}
            index={index}
            pose={toPose(pose.proximal)}
            q={q[joint.id] ?? 0}
            selected={selection?.kind === 'joint' && selection.id === joint.id}
            isDraft={isDraft}
            mode={isDraft ? 'select' : mode}
            onSelect={() => selectJoint(joint.id)}
            onPlace={(hit) => setDraftFromSurface({ ...hit, parentIndex: index })}
            onLinkPick={() => pickLinkEndpoint(joint.id)}
          />
        )
      })}

      <mesh
        position={fk.eeOrigin}
        onClick={(event) => {
          event.stopPropagation()
          if (linkPickState) pickLinkEndpoint('ee')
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
