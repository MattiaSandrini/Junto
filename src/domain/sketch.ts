import { jointMountLift, PRISMATIC_RAIL_HALF } from './attach'
import {
  alignZToAxis,
  identity,
  length,
  mul,
  normalize,
  originOf,
  rotationZ,
  rotationFromRpy,
  translation,
  type Mat4,
  type Vec3,
} from './math'

export type JointType = 'revolute' | 'prismatic'

export interface Joint {
  id: string
  type: JointType
  /** Origin of this joint expressed in the parent frame. */
  offset: Vec3
  /** Direction of the joint axis expressed in the parent frame (need not be unit length). */
  axis: Vec3
}

/**
 * A link is a placed beam primitive. Its base point (`offset`) and direction
 * (`axis`) are expressed in the distal frame of the support joint, or in the
 * base (world) frame when `parentJointId` is null. The beam starts at the base
 * point and extends `length` units along `axis`.
 */
export interface Link {
  id: string
  /** Support joint id, or null when mounted on the base (world) frame. */
  parentJointId: string | null
  /** Base point of the beam in the support distal frame. */
  offset: Vec3
  /** Unit direction of the beam in the support distal frame. */
  axis: Vec3
  /** Beam length. */
  length: number
}

/**
 * A kinematic frame used by the DH Frames Lab. The anchored base reference
 * F_b (jointId === null) lives at the world origin; every other frame is
 * expressed in the distal frame of the joint it is attached to.
 * Rotation is Rz(rz) Ry(ry) Rx(rx).
 */
export interface Frame {
  id: string
  jointId: string | null
  position: Vec3
  rpy: Vec3
}

/** Editable DH base frame F0, expressed local to joint 1's proximal frame. */
export interface Frame0Pose {
  position: Vec3
  rpy: Vec3
}

export interface Project {
  schemaVersion: 2
  convention: 'standard'
  joints: Joint[]
  links: Link[]
  /** End-effector pose in the last joint's distal frame: position + RPY orientation. */
  tool: { offset: Vec3; rpy?: Vec3 }
  /** True once the end effector has been placed (or loaded from a project). */
  eePlaced: boolean
  /** Ordered frame set: anchored base reference (F_b) and one frame per joint (F1..Fn). */
  frames: Frame[]
  /** Optional custom pose for DH frame F0 (local to joint 1 proximal); omitted = canonical. */
  frame0?: Frame0Pose
}

interface JointPose {
  /** Frame at the joint (aligned with the joint axis, before the joint motion). */
  proximal: Mat4
  /** Frame after applying the joint variable q. */
  distal: Mat4
  origin: Vec3
}

export interface SketchPose {
  joints: JointPose[]
  ee: Mat4
  eeOrigin: Vec3
}

export const PRESET_NAMES = ['2R planar', '3R spatial', 'SCARA'] as const
export type PresetName = (typeof PRESET_NAMES)[number]

function mk(id: string, type: JointType, offset: Vec3, axis: Vec3): Joint {
  return { id, type, offset, axis }
}

/** Default frame set: anchored F_b base reference plus one identity frame per joint. */
export function defaultFramesFor(joints: Joint[]): Frame[] {
  return [
    { id: 'frame-base', jointId: null, position: [0, 0, 0], rpy: [0, 0, 0] },
    ...joints.map((j) => ({
      id: `frame-${j.id}`,
      jointId: j.id,
      position: [0, 0, 0] as Vec3,
      rpy: [0, 0, 0] as Vec3,
    })),
  ]
}

/** Blank workspace: no joints, no links, end effector at the origin. */
export function emptyProject(): Project {
  return {
    schemaVersion: 2,
    convention: 'standard',
    joints: [],
    links: [],
    tool: { offset: [0, 0, 0], rpy: [0, 0, 0] },
    eePlaced: false,
    frames: defaultFramesFor([]),
  }
}

/**
 * Chain links that reproduce the default beams between consecutive joints and
 * the tool. The first joint mounts straight on the base plate, so there is no
 * beam from the base frame.
 */
export function defaultLinksFor(joints: Joint[], toolOffset: Vec3): Link[] {
  const links: Link[] = []
  let n = 1
  const push = (parentJointId: string | null, offset: Vec3, axis: Vec3, len: number) => {
    if (len < 1e-6) return
    links.push({
      id: `link-${n++}`,
      parentJointId,
      offset,
      axis: normalize(axis),
      length: len,
    })
  }
  if (joints.length > 0) {
    for (let i = 0; i < joints.length - 1; i++) {
      push(joints[i].id, [0, 0, 0], joints[i + 1].offset, length(joints[i + 1].offset))
    }
    const last = joints[joints.length - 1]
    push(last.id, [0, 0, 0], toolOffset, length(toolOffset))
  }
  return links
}

/** Create a link with a fresh unique id given the existing links. */
export function makeLink(links: Link[], init: Omit<Link, 'id'>): Link {
  const used = new Set(links.map((l) => l.id))
  let n = 1
  while (used.has(`link-${n}`)) n++
  return { id: `link-${n}`, ...init }
}

export function createPreset(name: PresetName): Project {
  let joints: Joint[]
  let tool: Vec3
  let links: Link[] | undefined
  switch (name) {
    case '2R planar':
      joints = [
        mk('2r-j1', 'revolute', [0, 0, jointMountLift('revolute')], [0, 0, 1]),
        mk('2r-j2', 'revolute', [0.6, 0, 0], [0, 0, 1]),
      ]
      tool = [0.5, 0, 0]
      break
    case '3R spatial':
      joints = [
        mk('3r-j1', 'revolute', [0, 0, jointMountLift('revolute')], [0, 0, 1]),
        mk('3r-j2', 'revolute', [0, 0, 0.45], [0, 1, 0]),
        mk('3r-j3', 'revolute', [0.5, 0, 0], [0, 0, 1]),
      ]
      tool = [0.45, 0, 0]
      break
    case 'SCARA':
      joints = [
        mk('scara-j1', 'revolute', [0, 0, jointMountLift('revolute')], [0, 0, 1]),
        mk('scara-j2', 'revolute', [0.55, 0, 0], [0, 0, 1]),
        // Vertical quill pointing down; positive d extends the tool downwards.
        mk('scara-j3', 'prismatic', [0.45, 0, 0], [0, 0, -1]),
      ]
      // The end effector sits directly on the lower end of the prismatic rail.
      tool = [0, 0, PRISMATIC_RAIL_HALF]
      links = defaultLinksFor(joints, [0, 0, 0])
      break
  }
  return {
    schemaVersion: 2,
    convention: 'standard',
    joints,
    links: links ?? defaultLinksFor(joints, tool),
    tool: { offset: tool, rpy: [0, 0, 0] },
    eePlaced: true,
    frames: defaultFramesFor(joints),
  }
}

export function nextJointId(project: Project): string {
  let n = 1
  while (project.joints.some((j) => j.id === `j${n}`)) n++
  return `j${n}`
}

/**
 * Insert `joint` into the serial chain right after the joint at `parentIndex`
 * (-1 attaches to the base frame, i.e. inserts at the front). Joints that
 * follow the insertion point keep their local mount values and therefore
 * become children of the new joint. Links stay attached to their support.
 */
export function insertJoint(project: Project, parentIndex: number, joint: Joint): Project {
  const joints0 = project.joints
  const raw = parentIndex + 1
  const index = Math.max(0, Math.min(joints0.length, raw))
  const joints = [...joints0.slice(0, index), joint, ...joints0.slice(index)]
  const frames = [
    ...project.frames,
    {
      id: `frame-${joint.id}`,
      jointId: joint.id,
      position: [0, 0, 0] as Vec3,
      rpy: [0, 0, 0] as Vec3,
    },
  ]
  const next: Project = { ...project, joints, frames }
  // Inserting in front changes joint 1; a custom F0 belonged to the old J1 frame.
  if (index === 0) delete next.frame0
  return next
}

/** Remove a joint and the links mounted on it. */
export function removeJoint(project: Project, jointId: string): Project {
  const idx = project.joints.findIndex((j) => j.id === jointId)
  if (idx < 0) return project
  const joints = project.joints.filter((j) => j.id !== jointId)
  const links = project.links.filter((l) => l.parentJointId !== jointId)
  const frames = project.frames.filter((f) => f.jointId !== jointId)
  const next: Project = { ...project, joints, links, frames }
  // Removing the first joint changes joint 1; drop a custom F0.
  if (idx === 0) delete next.frame0
  return next
}

/** True when the base already has its single child (a joint or a link). */
function baseHasChild(project: Project): boolean {
  return project.joints.length > 0 || project.links.some((l) => l.parentJointId === null)
}

/** True when a joint already has its outgoing link. */
function jointHasChildLink(project: Project, jointId: string): boolean {
  return project.links.some((l) => l.parentJointId === jointId)
}

/** True when a joint already has a child joint further down the serial chain. */
function jointHasChildJoint(project: Project, jointId: string): boolean {
  const index = project.joints.findIndex((j) => j.id === jointId)
  return index >= 0 && index + 1 < project.joints.length
}

/**
 * True when a link already carries its child joint. In the serial chain the
 * link mounted on joint i (or on the base) is the edge to the next joint in
 * the chain (i + 1); it is occupied when that joint exists.
 */
function linkHasChildJoint(project: Project, linkId: string): boolean {
  const link = project.links.find((l) => l.id === linkId)
  if (!link) return true
  const supportIndex = linkSupportIndex(project, link)
  if (supportIndex < 0 && link.parentJointId) return true
  return supportIndex + 1 < project.joints.length
}

type AttachmentKind = 'base' | 'joint' | 'link' | 'rail'

interface AttachmentTarget {
  kind: AttachmentKind
  sourceId: string
  parentIndex: number
  surface?: string
}

function isLastJoint(project: Project, jointId: string): boolean {
  const index = project.joints.findIndex((j) => j.id === jointId)
  return index >= 0 && index === project.joints.length - 1
}

/** Can a new joint be mounted on this target? */
export function canAttachJoint(project: Project, target: AttachmentTarget): boolean {
  switch (target.kind) {
    case 'base':
      return !baseHasChild(project)
    case 'link':
      return !linkHasChildJoint(project, target.sourceId)
    case 'rail':
      return !jointHasChildJoint(project, target.sourceId)
    case 'joint':
      return false
  }
}

/** Can a new link be mounted on this target? */
export function canAttachLink(project: Project, target: AttachmentTarget): boolean {
  switch (target.kind) {
    case 'base':
      return !baseHasChild(project)
    case 'joint':
      return !jointHasChildLink(project, target.sourceId)
    case 'link':
    case 'rail':
      return false
  }
}

/** Can the end effector be placed on this target? */
export function canPlaceEndEffector(project: Project, target: AttachmentTarget): boolean {
  switch (target.kind) {
    case 'link':
      return target.surface === 'end' && !linkHasChildJoint(project, target.sourceId)
    case 'rail':
      return isLastJoint(project, target.sourceId)
    case 'base':
    case 'joint':
      return false
  }
}

/** Index of the support joint of a link; -1 when mounted on the base frame. */
export function linkSupportIndex(project: Project, link: Link): number {
  if (!link.parentJointId) return -1
  return project.joints.findIndex((j) => j.id === link.parentJointId)
}

/** World matrix of the link's local frame (z along the beam, base at the origin). */
export function linkFrame(project: Project, fk: SketchPose, link: Link): Mat4 | null {
  const idx = linkSupportIndex(project, link)
  if (link.parentJointId && idx < 0) return null
  const support = idx >= 0 ? fk.joints[idx].distal : identity()
  const rel = mul(
    translation(link.offset[0], link.offset[1], link.offset[2]),
    alignZToAxis(link.axis),
  )
  return mul(support, rel)
}

/**
 * Forward kinematics of the free sketch.
 *
 * Each joint i is defined by `offset` (origin in the parent's distal frame)
 * and `axis` (direction in the parent's frame). Its local frame is obtained
 * by rotating the parent z axis onto `axis` (shortest arc); the joint
 * variable then acts about/along that local z axis.
 */
export function sketchFK(project: Project, q: Record<string, number> = {}): SketchPose {
  let parent = identity()
  const joints: JointPose[] = []
  for (const joint of project.joints) {
    const value = q[joint.id] ?? 0
    const mount = mul(
      parent,
      translation(joint.offset[0], joint.offset[1], joint.offset[2]),
    )
    const aligned = mul(mount, alignZToAxis(joint.axis))
    const motion = joint.type === 'revolute' ? rotationZ(value) : translation(0, 0, value)
    const distal = mul(aligned, motion)
    joints.push({ proximal: aligned, distal, origin: originOf(mount) })
    parent = distal
  }
  const ee = mul(
    parent,
    mul(
      translation(project.tool.offset[0], project.tool.offset[1], project.tool.offset[2]),
      rotationFromRpy(project.tool.rpy ?? [0, 0, 0]),
    ),
  )
  return { joints, ee, eeOrigin: originOf(ee) }
}
