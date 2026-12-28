import { PRISMATIC_RAIL_HALF } from './attach'
import {
  alignZToAxis,
  dot,
  identity,
  invertRigid,
  length,
  mul,
  normalize,
  originOf,
  rotationZ,
  rotationFromRpy,
  scale,
  sub,
  transformDirection,
  transformPoint,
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
 * A kinematic frame used by the DH Frames Lab. F0 (jointId === null)
 * is expressed in the world frame; every other frame is expressed in the
 * distal frame of the joint it is attached to. Rotation is Rz(rz) Ry(ry) Rx(rx).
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

export interface JointPose {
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

/** Default base frame (F0) plus one identity frame attached to each joint. */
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

/** Chain links that reproduce the default beams between consecutive joints and the tool. */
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
    const first = joints[0]
    push(null, [0, 0, 0], first.offset, length(first.offset))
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
        mk('2r-j1', 'revolute', [0, 0, 0], [0, 0, 1]),
        mk('2r-j2', 'revolute', [0.6, 0, 0], [0, 0, 1]),
      ]
      tool = [0.5, 0, 0]
      break
    case '3R spatial':
      joints = [
        mk('3r-j1', 'revolute', [0, 0, 0], [0, 0, 1]),
        mk('3r-j2', 'revolute', [0, 0, 0.45], [0, 1, 0]),
        mk('3r-j3', 'revolute', [0.5, 0, 0], [0, 0, 1]),
      ]
      tool = [0.45, 0, 0]
      break
    case 'SCARA':
      joints = [
        mk('scara-j1', 'revolute', [0, 0, 0], [0, 0, 1]),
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
  return { ...project, joints, frames }
}

/** Remove a joint and the links mounted on it. */
export function removeJoint(project: Project, jointId: string): Project {
  const idx = project.joints.findIndex((j) => j.id === jointId)
  if (idx < 0) return project
  const joints = project.joints.filter((j) => j.id !== jointId)
  const links = project.links.filter((l) => l.parentJointId !== jointId)
  const frames = project.frames.filter((f) => f.jointId !== jointId)
  return { ...project, joints, links, frames }
}

/** True when the base already has its single child (a joint or a link). */
export function baseHasChild(project: Project): boolean {
  return project.joints.length > 0 || project.links.some((l) => l.parentJointId === null)
}

/** True when a joint already has its outgoing link. */
export function jointHasChildLink(project: Project, jointId: string): boolean {
  return project.links.some((l) => l.parentJointId === jointId)
}

/** True when a joint already has a child joint further down the serial chain. */
export function jointHasChildJoint(project: Project, jointId: string): boolean {
  const index = project.joints.findIndex((j) => j.id === jointId)
  return index >= 0 && index + 1 < project.joints.length
}

/**
 * True when a link already carries its child joint. In the serial chain the
 * link mounted on joint i (or on the base) is the edge to the next joint in
 * the chain (i + 1); it is occupied when that joint exists.
 */
export function linkHasChildJoint(project: Project, linkId: string): boolean {
  const link = project.links.find((l) => l.id === linkId)
  if (!link) return true
  const supportIndex = linkSupportIndex(project, link)
  if (supportIndex < 0 && link.parentJointId) return true
  return supportIndex + 1 < project.joints.length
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

function isVec3(v: unknown): v is Vec3 {
  return (
    Array.isArray(v) &&
    v.length === 3 &&
    v.every((n) => typeof n === 'number' && Number.isFinite(n))
  )
}

interface LegacyLink {
  id: string
  from: string
  to: string
}

function isLegacyLink(raw: Record<string, unknown>): boolean {
  return typeof raw.from === 'string' && typeof raw.to === 'string'
}

/** Convert old endpoint-based links into placed beams using the zero pose. */
function migrateLegacyLinks(
  projectBase: Project,
  rawLinks: LegacyLink[],
): Link[] {
  const fk = sketchFK(projectBase, {})
  const pointOf = (ref: string): Vec3 | null => {
    if (ref === 'base') return [0, 0, 0]
    if (ref === 'ee') return fk.eeOrigin
    const idx = projectBase.joints.findIndex((j) => j.id === ref)
    return idx >= 0 ? fk.joints[idx].origin : null
  }
  const out: Link[] = []
  for (const raw of rawLinks) {
    const a = pointOf(raw.from)
    const b = pointOf(raw.to)
    if (!a || !b) continue
    const d: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
    const len = length(d)
    if (len < 1e-6) continue
    let parentJointId: string | null = null
    if (raw.from !== 'base' && raw.from !== 'ee') {
      const idx = projectBase.joints.findIndex((j) => j.id === raw.from)
      if (idx >= 0) parentJointId = raw.from
    }
    const idx = parentJointId
      ? projectBase.joints.findIndex((j) => j.id === parentJointId)
      : -1
    const support = idx >= 0 ? fk.joints[idx].distal : identity()
    const inv = invertRigid(support)
    out.push({
      id: raw.id,
      parentJointId,
      offset: transformPoint(inv, a),
      axis: normalize(transformDirection(inv, d)),
      length: len,
    })
  }
  return out
}

/**
 * Older Robot Builder versions stored the visual surface offset of a link
 * (revolute radius, cap half-height, prismatic face) in link.offset, and the
 * child joint inherited it. That made joint distances depend on decorative
 * geometry. Move each link origin back to its parent joint frame and shift the
 * element mounted at its far end by the same vector, preserving the physical
 * robot while making link.length the true joint-to-joint distance.
 */
function normalizeLinkMounts(project: Project): Project {
  if (project.links.length === 0) return project
  const joints = project.joints.map((j) => ({ ...j, offset: [...j.offset] as Vec3 }))
  const tool = {
    ...project.tool,
    offset: [...project.tool.offset] as Vec3,
    rpy: [...(project.tool.rpy ?? ([0, 0, 0] as Vec3))] as Vec3,
  }
  let changed = false
  const links = project.links.map((link) => {
    const off = link.offset
    if (length(off) < 1e-9) return link
    if (link.parentJointId !== null && !joints.some((j) => j.id === link.parentJointId)) {
      return link
    }
    const pIdx = link.parentJointId === null
      ? -1
      : joints.findIndex((j) => j.id === link.parentJointId)
    const axis = normalize(link.axis)
    const matchesFarEnd = (offset: Vec3): boolean => {
      const delta = sub(offset, off)
      const along = dot(delta, axis)
      const radial = length(sub(delta, scale(axis, along)))
      const endLike = Math.abs(along - link.length) <= 3e-3 && radial <= 3e-3
      const sideLike =
        Math.abs(along - link.length / 2) <= 3e-3 && radial <= 0.06
      return endLike || sideLike
    }
    let moved = false
    const next = joints[pIdx + 1]
    if (next && matchesFarEnd(next.offset)) {
      next.offset = sub(next.offset, off)
      moved = true
    } else if (project.eePlaced && !next && pIdx === joints.length - 1 && matchesFarEnd(tool.offset)) {
      tool.offset = sub(tool.offset, off)
      moved = true
    }
    if (!moved) return link
    changed = true
    return { ...link, offset: [0, 0, 0] as Vec3 }
  })
  if (!changed) return project
  return { ...project, joints, links, tool }
}

export function parseProject(text: string): Project {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('Invalid JSON file.')
  }
  if (!data || typeof data !== 'object') throw new Error('Project must be an object.')
  const obj = data as Record<string, unknown>
  if (obj.schemaVersion !== 1 && obj.schemaVersion !== 2) {
    throw new Error('Unsupported project version.')
  }
  if (obj.convention !== 'standard') {
    throw new Error('Only the standard DH convention is supported.')
  }
  if (!Array.isArray(obj.joints)) throw new Error('Missing joints array.')
  const ids = new Set<string>()
  const joints: Joint[] = obj.joints.map((raw, index) => {
    if (!raw || typeof raw !== 'object') throw new Error(`Joint ${index + 1} is invalid.`)
    const j = raw as Record<string, unknown>
    if (typeof j.id !== 'string' || j.id.trim() === '') {
      throw new Error(`Joint ${index + 1} has no id.`)
    }
    if (ids.has(j.id)) throw new Error(`Duplicate joint id "${j.id}".`)
    ids.add(j.id)
    if (j.type !== 'revolute' && j.type !== 'prismatic') {
      throw new Error(`Joint ${j.id} has an unknown type.`)
    }
    if (!isVec3(j.offset)) throw new Error(`Joint ${j.id} has an invalid offset.`)
    if (!isVec3(j.axis) || (j.axis[0] === 0 && j.axis[1] === 0 && j.axis[2] === 0)) {
      throw new Error(`Joint ${j.id} needs a non-zero axis.`)
    }
    return { id: j.id, type: j.type, offset: j.offset, axis: j.axis }
  })

  const toolRaw = obj.tool as Record<string, unknown> | undefined
  if (!toolRaw || !isVec3(toolRaw.offset)) throw new Error('Missing tool offset.')
  const rpy = isVec3(toolRaw.rpy) ? toolRaw.rpy : ([0, 0, 0] as Vec3)
  const tool = { offset: toolRaw.offset, rpy }

  const eePlaced =
    typeof obj.eePlaced === 'boolean'
      ? obj.eePlaced
      : tool.offset[0] !== 0 || tool.offset[1] !== 0 || tool.offset[2] !== 0
  const projectBase: Project = {
    schemaVersion: 2,
    convention: 'standard',
    joints,
    links: [],
    tool,
    eePlaced,
    frames: defaultFramesFor(joints),
  }

  let links: Link[]
  if (obj.links === undefined) {
    links = defaultLinksFor(joints, tool.offset)
  } else {
    if (!Array.isArray(obj.links)) throw new Error('Missing links array.')
    const linkIds = new Set<string>()
    const parsed: unknown[] = []
    for (let index = 0; index < obj.links.length; index++) {
      const raw = obj.links[index]
      if (!raw || typeof raw !== 'object') throw new Error(`Link ${index + 1} is invalid.`)
      const l = raw as Record<string, unknown>
      if (typeof l.id !== 'string' || l.id.trim() === '') {
        throw new Error(`Link ${index + 1} has no id.`)
      }
      if (linkIds.has(l.id)) throw new Error(`Duplicate link id "${l.id}".`)
      linkIds.add(l.id)
      parsed.push(l)
    }
    if (parsed.length > 0 && parsed.every((l) => isLegacyLink(l as Record<string, unknown>))) {
      links = migrateLegacyLinks(
        projectBase,
        parsed as LegacyLink[],
      )
    } else {
      links = parsed.map((raw, index) => {
        const l = raw as Record<string, unknown>
        const parent = l.parentJointId
        if (parent !== null && (typeof parent !== 'string' || !ids.has(parent))) {
          throw new Error(`Link ${l.id as string} is mounted on an unknown joint.`)
        }
        if (!isVec3(l.offset)) throw new Error(`Link ${index + 1} has an invalid offset.`)
        if (!isVec3(l.axis) || length(l.axis) < 1e-9) {
          throw new Error(`Link ${index + 1} needs a non-zero axis.`)
        }
        if (typeof l.length !== 'number' || !Number.isFinite(l.length) || l.length <= 0) {
          throw new Error(`Link ${index + 1} has an invalid length.`)
        }
        return {
          id: l.id as string,
          parentJointId: parent,
          offset: l.offset,
          axis: normalize(l.axis),
          length: l.length,
        }
      })
    }
  }

  let frames: Frame[]
  if (obj.frames === undefined) {
    // v1 projects (and hand-written minimal files) start with default frames.
    frames = defaultFramesFor(joints)
  } else {
    if (!Array.isArray(obj.frames)) throw new Error('Missing frames array.')
    const frameIds = new Set<string>()
    const seenJointIds = new Set<string>()
    let baseCount = 0
    const parsed: Frame[] = obj.frames.map((raw, index) => {
      if (!raw || typeof raw !== 'object') throw new Error(`Frame ${index + 1} is invalid.`)
      const f = raw as Record<string, unknown>
      if (typeof f.id !== 'string' || f.id.trim() === '') {
        throw new Error(`Frame ${index + 1} has no id.`)
      }
      if (frameIds.has(f.id)) throw new Error(`Duplicate frame id \"${f.id}\".`)
      frameIds.add(f.id)
      if (f.jointId !== null && (typeof f.jointId !== 'string' || !ids.has(f.jointId))) {
        throw new Error(`Frame ${f.id} is attached to an unknown joint.`)
      }
      if (f.jointId === null) baseCount++
      else {
        if (seenJointIds.has(f.jointId)) {
          throw new Error(`Joint \"${f.jointId}\" has more than one frame.`)
        }
        seenJointIds.add(f.jointId)
      }
      if (!isVec3(f.position)) throw new Error(`Frame ${f.id} has an invalid position.`)
      if (!isVec3(f.rpy)) throw new Error(`Frame ${f.id} has an invalid rotation.`)
      return {
        id: f.id,
        jointId: f.jointId as string | null,
        position: f.position,
        rpy: f.rpy,
      }
    })
    if (baseCount !== 1) throw new Error('Project needs exactly one base frame (F0).')
    for (const j of joints) {
      if (!seenJointIds.has(j.id)) throw new Error(`Joint \"${j.id}\" has no frame.`)
    }
    frames = parsed
  }

  let frame0: Frame0Pose | undefined
  if (obj.frame0 !== undefined) {
    if (!obj.frame0 || typeof obj.frame0 !== 'object') {
      throw new Error('Frame 0 is invalid.')
    }
    const raw0 = obj.frame0 as Record<string, unknown>
    if (!isVec3(raw0.position) || !isVec3(raw0.rpy)) {
      throw new Error('Frame 0 has an invalid pose.')
    }
    frame0 = { position: raw0.position, rpy: raw0.rpy }
  }

  const parsedProject = frame0
    ? { ...projectBase, links, frames, frame0 }
    : { ...projectBase, links, frames }
  return normalizeLinkMounts(parsedProject)
}
