import { useMemo } from 'react'
import { useAppStore, usePreviewProject } from '../store'
import { sketchFK, type Joint, type LinkEndpoint, type Project, type SketchPose } from '../domain/sketch'
import type { Vec3 } from '../domain/math'
import { beamBetween, toPose, type PoseProp } from './transform'

function endpointPoint(ref: LinkEndpoint, project: Project, fk: SketchPose): Vec3 | null {
  if (ref === 'base') return [0, 0, 0]
  if (ref === 'ee') return fk.eeOrigin
  const idx = project.joints.findIndex((j) => j.id === ref)
  return idx >= 0 ? fk.joints[idx].origin : null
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
  pose,
  q,
  selected,
  isDraft,
  onSelect,
}: {
  joint: Joint
  pose: PoseProp
  q: number
  selected: boolean
  isDraft: boolean
  onSelect: () => void
}) {
  const handleClick = (event: { stopPropagation: () => void }) => {
    event.stopPropagation()
    if (!isDraft) onSelect()
  }
  const emissiveIntensity = isDraft ? 0.45 : selected ? 0.35 : 0.06
  if (joint.type === 'revolute') {
    const mainColor = isDraft ? '#a3e635' : selected ? '#ffb066' : '#ff8a3d'
    // Rotation indicator: thin ring + tick. Muted and subtle unless selected.
    const ringColor = isDraft ? '#d9f99d' : selected ? '#ffe08a' : '#8f7d52'
    const ringTube = isDraft ? 0.016 : selected ? 0.018 : 0.009
    const ringEmissive = isDraft ? 0.35 : selected ? 0.3 : 0
    const tickSize: [number, number, number] = isDraft
      ? [0.065, 0.03, 0.03]
      : selected
        ? [0.06, 0.026, 0.026]
        : [0.04, 0.016, 0.016]
    return (
      <group position={pose.position} quaternion={pose.quaternion}>
        <mesh rotation={[Math.PI / 2, 0, 0]} onClick={handleClick}>
          <cylinderGeometry args={[0.085, 0.085, 0.24, 28]} />
          <meshStandardMaterial
            color={mainColor}
            emissive={isDraft ? '#a3e635' : '#ff8a3d'}
            emissiveIntensity={emissiveIntensity}
            roughness={0.35}
            metalness={0.2}
          />
        </mesh>
        <group rotation={[0, 0, q]}>
          <mesh onClick={handleClick}>
            <torusGeometry args={[0.145, ringTube, 12, 44]} />
            <meshStandardMaterial
              color={ringColor}
              emissive={isDraft ? '#a3e635' : '#ffd166'}
              emissiveIntensity={ringEmissive}
              roughness={0.45}
            />
          </mesh>
          <mesh position={[0.145, 0, 0]} onClick={handleClick}>
            <boxGeometry args={tickSize} />
            <meshStandardMaterial color={ringColor} roughness={0.45} />
          </mesh>
        </group>
        <mesh>
          <sphereGeometry args={[0.035, 16, 16]} />
          <meshStandardMaterial color="#c6ccd6" roughness={0.4} />
        </mesh>
      </group>
    )
  }
  return (
    <group position={pose.position} quaternion={pose.quaternion}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.024, 0.024, 0.7, 12]} />
        <meshStandardMaterial color="#6b7588" roughness={0.45} />
      </mesh>
      <group position={[0, 0, q]}>
        <mesh onClick={handleClick}>
          <boxGeometry args={[0.18, 0.18, 0.2]} />
          <meshStandardMaterial
            color={isDraft ? '#a3e635' : selected ? '#7fd4ff' : '#4cc2ff'}
            emissive={isDraft ? '#a3e635' : '#4cc2ff'}
            emissiveIntensity={emissiveIntensity}
            roughness={0.35}
            metalness={0.15}
          />
        </mesh>
      </group>
      <mesh>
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

function BasePlate() {
  return (
    <group position={[0, 0, -0.03]}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.3, 0.34, 0.06, 40]} />
        <meshStandardMaterial color="#232830" roughness={0.6} metalness={0.2} />
      </mesh>
    </group>
  )
}

export function JuntoScene() {
  const q = useAppStore((s) => s.q)
  const selection = useAppStore((s) => s.selection)
  const selectJoint = useAppStore((s) => s.selectJoint)
  const selectLink = useAppStore((s) => s.selectLink)
  const preview = usePreviewProject()

  const fk = useMemo(() => sketchFK(preview.project, q), [preview.project, q])
  const joints = preview.project.joints
  const links = preview.project.links

  return (
    <group rotation={[-Math.PI / 2, 0, 0]}>
      {/* Floor grid on the base plane, just under the base plate */}
      <gridHelper
        args={[12, 24, '#4a5160', '#2a303b']}
        rotation={[Math.PI / 2, 0, 0]}
        position={[0, 0, -0.062]}
      />
      <BasePlate />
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
            onSelect={() => selectLink(link.id)}
          />
        )
      })}

      {joints.map((joint, index) => {
        const pose = fk.joints[index]
        return (
          <JointVisual
            key={joint.id}
            joint={joint}
            pose={toPose(pose.proximal)}
            q={q[joint.id] ?? 0}
            selected={selection?.kind === 'joint' && selection.id === joint.id}
            isDraft={joint.id === preview.draftId}
            onSelect={() => selectJoint(joint.id)}
          />
        )
      })}

      <mesh position={fk.eeOrigin}>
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
