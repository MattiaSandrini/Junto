import { useMemo } from 'react'
import { useAppStore } from '../store'
import type { MenuTarget } from '../store'
import {
  linkFrame,
  linkSupportIndex,
  sketchFK,
  type Joint,
} from '../domain/sketch'
import { baseTop, PRISMATIC_RAIL_HALF, type SurfaceAttachment } from '../domain/attach'
import {
  identity,
  mul,
  translation,
  type Mat4,
} from '../domain/math'
import { analyseFrames, DH_BASE_FRAME_ID } from '../domain/frames'
import { AxisGizmo } from './AxisGizmo'
import { OrientationGizmo } from './OrientationGizmo'
import { FrameGizmo } from './FrameGizmo'
import { FrameVisual } from './FrameVisual'
import { FrameLabels, type FrameLabelItem } from './FrameLabels'
import { toPose, type PoseProp } from './transform'
import { jointLabel, linkLabel } from '../ui/format'
import { AxesTriad } from './AxesTriad'
import { BasePlate } from './BasePlate'
import { Gripper } from './Gripper'
import { JointVisual } from './JointVisual'
import { LinkVisual } from './LinkVisual'

const IDENTITY_MAT = identity()
const IDENTITY_POSE = toPose(IDENTITY_MAT)

const GHOST_PARTS: { position: [number, number, number]; size: [number, number, number] }[] = [
  { position: [-0.015, 0, 0], size: [0.04, 0.18, 0.06] },
  { position: [0.065, 0.07, 0], size: [0.16, 0.04, 0.06] },
  { position: [0.065, -0.07, 0], size: [0.16, 0.04, 0.06] },
]

/** Wireframe gripper showing where the projected DH chain places the tool. */
function GhostGripper({ pose, toolOffset }: { pose: PoseProp; toolOffset: [number, number, number] }) {
  const q = useMemo(() => {
    const len = Math.hypot(toolOffset[0], toolOffset[1], toolOffset[2])
    if (len < 1e-6) return [0, 0, 0, 1] as [number, number, number, number]
    // Minimal quaternion from +X onto the tool offset direction.
    const x = toolOffset[0] / len
    const y = toolOffset[1] / len
    const z = toolOffset[2] / len
    if (x < -0.999999) return [0, 1, 0, 0] as [number, number, number, number]
    const s = Math.sqrt((1 + x) * 2)
    return [0, z / s, -y / s, s / 2] as [number, number, number, number]
  }, [toolOffset[0], toolOffset[1], toolOffset[2]])
  return (
    <group position={pose.position} quaternion={pose.quaternion}>
      <group quaternion={q}>
        {GHOST_PARTS.map((part, i) => (
          <mesh key={i} position={part.position}>
            <boxGeometry args={part.size} />
            <meshBasicMaterial color="#c4b5fd" wireframe transparent opacity={0.8} depthTest={false} />
          </mesh>
        ))}
      </group>
      <AxesTriad pose={{ position: [0, 0, 0], quaternion: [0, 0, 0, 1] }} length={0.18} />
    </group>
  )
}

export function JuntoScene() {
  const project = useAppStore((s) => s.project)
  const q = useAppStore((s) => s.q)
  const activeTab = useAppStore((s) => s.activeTab)
  const selection = useAppStore((s) => s.selection)
  const framesChecked = useAppStore((s) => s.framesChecked)
  const showFrameRings = useAppStore((s) => s.showFrameRings)
  const hiddenFrameIds = useAppStore((s) => s.hiddenFrameIds)
  const contextMenu = useAppStore((s) => s.contextMenu)
  const selectJoint = useAppStore((s) => s.selectJoint)
  const selectLink = useAppStore((s) => s.selectLink)
  const selectFrame = useAppStore((s) => s.selectFrame)
  const selectEndEffector = useAppStore((s) => s.selectEndEffector)
  const updateJoint = useAppStore((s) => s.updateJoint)
  const updateToolRpy = useAppStore((s) => s.updateToolRpy)
  const openContextMenu = useAppStore((s) => s.openContextMenu)

  const fk = useMemo(() => sketchFK(project, q), [project, q])
  const framesMode = activeTab === 'frames'
  const analysis = useMemo(() => analyseFrames(project, q), [project, q])
  const selectedFrame =
    selection?.kind === 'frame'
      ? selection.id === DH_BASE_FRAME_ID
        ? analysis.frame0
        : analysis.frames.find((f) => f.frame.id === selection.id) ?? null
      : null
  const hiddenFrames = new Set(hiddenFrameIds)
  const frameLabels: FrameLabelItem[] = []
  if (framesMode) {
    if (project.joints.length > 0 && !hiddenFrames.has(DH_BASE_FRAME_ID)) {
      const f0 = analysis.frame0
      frameLabels.push({
        key: DH_BASE_FRAME_ID,
        text: f0.label,
        world: f0.world,
        offset: [-0.12, 0.02, 0.1],
        selected: selectedFrame?.frame.id === DH_BASE_FRAME_ID,
        invalid: framesChecked && !f0.valid,
      })
    }
    for (const status of analysis.frames) {
      if (hiddenFrames.has(status.frame.id)) continue
      const i = status.index
      frameLabels.push({
        key: status.frame.id,
        text: status.label,
        world: status.frame.jointId === null ? IDENTITY_MAT : status.world,
        offset: [i % 2 === 0 ? 0.12 : -0.12, i % 3 === 1 ? 0.035 : 0, 0.12],
        selected: selectedFrame?.frame.id === status.frame.id,
        invalid: framesChecked && !status.valid,
      })
    }
    if (project.eePlaced && !hiddenFrames.has('frame-ee-reference')) {
      frameLabels.push({
        key: 'frame-ee-reference',
        text: 'F_e',
        world: fk.ee,
        offset: [0, 0, 0.14],
        selected: false,
        invalid: false,
        reference: true,
      })
    }
  }

  const openMenu = (x: number, y: number, target: MenuTarget) => {
    if (framesMode) return
    openContextMenu({ x, y, target })
  }

  const openJointMenu = (
    index: number,
    joint: Joint,
    x: number,
    y: number,
    hit: SurfaceAttachment,
    surface: string,
  ) => {
    openMenu(x, y, {
      kind: 'joint',
      label: jointLabel(index + 1),
      sourceId: joint.id,
      parentJointId: joint.id,
      parentIndex: index,
      offset: hit.offset,
      axis: hit.axis,
      surface,
    })
  }

  const selectedJointIndex =
    selection?.kind === 'joint' ? project.joints.findIndex((j) => j.id === selection.id) : -1
  const selectedJoint = selectedJointIndex >= 0 ? project.joints[selectedJointIndex] : null
  const selectedEe = selection?.kind === 'ee' && project.eePlaced
  let gizmoMount: Mat4 | null = null
  if (selectedJoint) {
    const parentFrame =
      selectedJointIndex === 0 ? identity() : fk.joints[selectedJointIndex - 1].distal
    gizmoMount = mul(
      parentFrame,
      translation(selectedJoint.offset[0], selectedJoint.offset[1], selectedJoint.offset[2]),
    )
  }

  const activeSurfaceFor = (kinds: string[], sourceId: string): string | null => {
    if (!contextMenu || framesMode) return null
    const t = contextMenu.target
    return kinds.includes(t.kind) && t.sourceId === sourceId ? t.surface : null
  }

  return (
    <>
    <group rotation={[-Math.PI / 2, 0, 0]}>
      {/* Floor grid on the base plane, just under the base plate */}
      <gridHelper
        name="junto-export-hide"
        args={[12, 24, '#4a5160', '#2a303b']}
        rotation={[Math.PI / 2, 0, 0]}
        position={[0, 0, -0.062]}
      />
      <BasePlate
        neutral={framesMode}
        activeSurface={
          !framesMode && contextMenu?.target.kind === 'base' ? contextMenu.target.surface : null
        }
        onClick={(event) => {
          event.stopPropagation()
          if (!framesMode) selectJoint(null)
        }}
        onContextMenu={(event) => {
          event.stopPropagation()
          event.nativeEvent.preventDefault()
          if (framesMode) return
          const base = baseTop()
          openMenu(event.nativeEvent.clientX, event.nativeEvent.clientY, {
            kind: 'base',
            label: 'Base',
            sourceId: 'base',
            parentJointId: null,
            parentIndex: -1,
            offset: base.offset,
            axis: base.axis,
            surface: 'top',
          })
        }}
      />
      {!framesMode && (
        <group name="junto-export-hide">
          <AxesTriad pose={IDENTITY_POSE} length={0.3} />
          {selectedJoint && gizmoMount && (
            <AxisGizmo
              axis={selectedJoint.axis}
              pose={toPose(gizmoMount)}
              onChange={(axis) => updateJoint(selectedJoint.id, { axis })}
            />
          )}
          {selectedEe && (
            <OrientationGizmo
              rpy={project.tool.rpy ?? [0, 0, 0]}
              pose={toPose(fk.ee)}
              onChange={updateToolRpy}
            />
          )}
        </group>
      )}

      {project.joints.map((joint, index) => (
        <JointVisual
          key={joint.id}
          joint={joint}
          pose={toPose(fk.joints[index].proximal)}
          q={q[joint.id] ?? 0}
          selected={selection?.kind === 'joint' && selection.id === joint.id}
          neutral={framesMode}
          activeSurface={activeSurfaceFor(['joint', 'rail'], joint.id)}
          onSelect={() => selectJoint(joint.id)}
          onMenu={(x, y, hit, surface) => openJointMenu(index, joint, x, y, hit, surface)}
          onRailMenu={(x, y, sign) =>
            openMenu(x, y, {
              kind: 'rail',
              label: jointLabel(index + 1),
              sourceId: joint.id,
              parentJointId: joint.id,
              parentIndex: index,
              offset: [0, 0, sign * PRISMATIC_RAIL_HALF],
              axis: [0, 0, sign],
              surface: sign > 0 ? 'rail +Z' : 'rail −Z',
            })
          }
        />
      ))}

      {project.links.map((link, index) => {
        const world = linkFrame(project, fk, link)
        if (!world) return null
        const supportIndex = linkSupportIndex(project, link)
        return (
          <LinkVisual
            key={link.id}
            link={link}
            pose={toPose(world)}
            selected={selection?.kind === 'link' && selection.id === link.id}
            neutral={framesMode}
            activeSurface={activeSurfaceFor(['link'], link.id)}
            onSelect={() => selectLink(link.id)}
            onMenu={(x, y, hit, surface) =>
              openMenu(x, y, {
                kind: 'link',
                label: linkLabel(index + 1),
                sourceId: link.id,
                parentJointId: link.parentJointId,
                parentIndex: supportIndex,
                offset: hit.offset,
                axis: hit.axis,
                surface,
              })
            }
          />
        )
      })}

      {project.eePlaced && (
        <>
          <Gripper
            pose={toPose(fk.ee)}
            toolOffset={project.tool.offset}
            neutral={framesMode}
            selected={!framesMode && selection?.kind === 'ee'}
            onSelect={framesMode ? undefined : selectEndEffector}
          />
          {!framesMode && (
            <group name="junto-export-hide">
              <AxesTriad pose={toPose(fk.ee)} length={0.18} labels={['N', 'S', 'A']} />
            </group>
          )}
        </>
      )}

      {framesMode && (
        <group name="junto-export-hide">
          {project.joints.length > 0 && !hiddenFrames.has(DH_BASE_FRAME_ID) && (
            <FrameVisual
              pose={toPose(analysis.frame0.world)}
              selected={selectedFrame?.frame.id === DH_BASE_FRAME_ID}
              checked={framesChecked}
              invalid={framesChecked && !analysis.frame0.valid}
              order={selectedFrame?.frame.id === DH_BASE_FRAME_ID ? 2000 : 6}
              axisLabels={
                selectedFrame?.frame.id === DH_BASE_FRAME_ID
                  ? ['X', 'Y', 'Z']
                  : undefined
              }
              onSelect={() => selectFrame(DH_BASE_FRAME_ID)}
            />
          )}
          {analysis.frames.filter((status) => !hiddenFrames.has(status.frame.id)).map((status) => (
            <FrameVisual
              key={status.frame.id}
              pose={
                status.frame.jointId === null
                  ? IDENTITY_POSE
                  : toPose(status.world)
              }
              selected={selectedFrame?.frame.id === status.frame.id}
              checked={framesChecked}
              invalid={framesChecked && !status.valid}
              axisLabels={
                selectedFrame?.frame.id === status.frame.id
                  ? ['X', 'Y', 'Z']
                  : undefined
              }
              order={
                selectedFrame?.frame.id === status.frame.id
                  ? 2000
                  : 10 + status.index * 4
              }
              onSelect={
                status.frame.jointId === null
                  ? undefined
                  : () => selectFrame(status.frame.id)
              }
            />
          ))}
          {project.eePlaced && !hiddenFrames.has('frame-ee-reference') && (
            <FrameVisual
              pose={toPose(fk.ee)}
              selected={false}
              checked={framesChecked}
              invalid={false}
              reference
              axisLabels={['N', 'S', 'A']}
              order={10 + analysis.frames.length * 4}
            />
          )}
          {selectedFrame && showFrameRings && !hiddenFrames.has(selectedFrame.frame.id) && (
            <FrameGizmo
              frameId={selectedFrame.frame.id}
              rpy={selectedFrame.frame.rpy}
              pose={toPose(selectedFrame.world)}
            />
          )}
          {framesChecked &&
            project.eePlaced &&
            analysis.ghostEe &&
            (analysis.cumulativeResidualNorm > 1e-4 ||
              analysis.cumulativeResidualAngle > 1e-4) && (
              <GhostGripper
                pose={toPose(analysis.ghostEe)}
                toolOffset={project.tool.offset}
              />
            )}
        </group>
      )}
    </group>
    {framesMode && <FrameLabels labels={frameLabels} />}
    </>
  )
}
