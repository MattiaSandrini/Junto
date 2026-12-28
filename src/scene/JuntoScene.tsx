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
import { AxisGizmo } from './AxisGizmo'
import { toPose } from './transform'
import { AxesTriad } from './AxesTriad'
import { BasePlate } from './BasePlate'
import { Gripper } from './Gripper'
import { JointVisual } from './JointVisual'
import { LinkVisual } from './LinkVisual'

const IDENTITY_POSE = toPose(identity())

export function JuntoScene() {
  const project = useAppStore((s) => s.project)
  const q = useAppStore((s) => s.q)
  const selection = useAppStore((s) => s.selection)
  const contextMenu = useAppStore((s) => s.contextMenu)
  const selectJoint = useAppStore((s) => s.selectJoint)
  const selectLink = useAppStore((s) => s.selectLink)
  const openContextMenu = useAppStore((s) => s.openContextMenu)

  const fk = useMemo(() => sketchFK(project, q), [project, q])

  const openMenu = (x: number, y: number, target: MenuTarget) => {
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
      label: `J${index + 1}`,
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
    if (!contextMenu) return null
    const t = contextMenu.target
    return kinds.includes(t.kind) && t.sourceId === sourceId ? t.surface : null
  }

  return (
    <group rotation={[-Math.PI / 2, 0, 0]}>
      {/* Floor grid on the base plane, just under the base plate */}
      <gridHelper
        name="junto-export-hide"
        args={[12, 24, '#4a5160', '#2a303b']}
        rotation={[Math.PI / 2, 0, 0]}
        position={[0, 0, -0.062]}
      />
      <BasePlate
        activeSurface={
          contextMenu?.target.kind === 'base' ? contextMenu.target.surface : null
        }
        onClick={(event) => {
          event.stopPropagation()
          selectJoint(null)
        }}
        onContextMenu={(event) => {
          event.stopPropagation()
          event.nativeEvent.preventDefault()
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
      <group name="junto-export-hide">
        <AxesTriad pose={IDENTITY_POSE} length={0.3} />
        {selectedJoint && gizmoMount && (
          <AxisGizmo
            jointId={selectedJoint.id}
            axis={selectedJoint.axis}
            pose={toPose(gizmoMount)}
          />
        )}
      </group>

      {project.joints.map((joint, index) => (
        <JointVisual
          key={joint.id}
          joint={joint}
          pose={toPose(fk.joints[index].proximal)}
          q={q[joint.id] ?? 0}
          selected={selection?.kind === 'joint' && selection.id === joint.id}
          activeSurface={activeSurfaceFor(['joint', 'rail'], joint.id)}
          onSelect={() => selectJoint(joint.id)}
          onMenu={(x, y, hit, surface) => openJointMenu(index, joint, x, y, hit, surface)}
          onRailMenu={(x, y, sign) =>
            openMenu(x, y, {
              kind: 'rail',
              label: `J${index + 1}`,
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
            activeSurface={activeSurfaceFor(['link'], link.id)}
            onSelect={() => selectLink(link.id)}
            onMenu={(x, y, hit, surface) =>
              openMenu(x, y, {
                kind: 'link',
                label: `L${index + 1}`,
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
          <Gripper pose={toPose(fk.ee)} toolOffset={project.tool.offset} />
          <group name="junto-export-hide">
            <AxesTriad pose={toPose(fk.ee)} length={0.18} />
          </group>
        </>
      )}
    </group>
  )
}
