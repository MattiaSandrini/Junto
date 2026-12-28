import type { DHConvention } from './dh'
import {
  alignZToAxis,
  identity,
  mul,
  originOf,
  rotationZ,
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

/** A link endpoint: the base frame ('base'), a joint id, or the end effector ('ee'). */
export type LinkEndpoint = string

export interface Link {
  id: string
  from: LinkEndpoint
  to: LinkEndpoint
}

export interface Project {
  schemaVersion: 1
  convention: DHConvention
  joints: Joint[]
  /**
   * Explicit, user-editable links. Each link is a visual beam between two
   * endpoints (base, a joint, or the end effector); links do not affect kinematics.
   */
  links: Link[]
  /** End-effector / tool offset in the last joint's distal frame. */
  tool: { offset: Vec3 }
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

/** Generate the default chain links: base -> J1 -> ... -> Jn -> end effector. */
export function defaultLinksFor(joints: Joint[]): Link[] {
  if (joints.length === 0) return []
  const links: Link[] = []
  let n = 1
  const push = (from: LinkEndpoint, to: LinkEndpoint) => {
    links.push({ id: `link-${n++}`, from, to })
  }
  push('base', joints[0].id)
  for (let i = 0; i < joints.length - 1; i++) push(joints[i].id, joints[i + 1].id)
  push(joints[joints.length - 1].id, 'ee')
  return links
}

/** Create a link with a fresh unique id given the existing links. */
export function makeLink(links: Link[], from: LinkEndpoint, to: LinkEndpoint): Link {
  const used = new Set(links.map((l) => l.id))
  let n = 1
  while (used.has(`link-${n}`)) n++
  return { id: `link-${n}`, from, to }
}

export function createPreset(name: PresetName): Project {
  let joints: Joint[]
  let tool: Vec3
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
        mk('scara-j3', 'prismatic', [0.45, 0, 0], [0, 0, 1]),
      ]
      tool = [0, 0, -0.15]
      break
  }
  return {
    schemaVersion: 1,
    convention: 'standard',
    joints,
    links: defaultLinksFor(joints),
    tool: { offset: tool },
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
 * become children of the new joint. The chain edge between the previous and
 * next endpoint is replaced by two edges through the new joint.
 */
export function insertJoint(project: Project, parentIndex: number, joint: Joint): Project {
  const joints0 = project.joints
  const raw = parentIndex + 1
  const index = Math.max(0, Math.min(joints0.length, raw))
  const prevRef: LinkEndpoint = index === 0 ? 'base' : joints0[index - 1].id
  const nextRef: LinkEndpoint = index === joints0.length ? 'ee' : joints0[index].id
  const joints = [...joints0.slice(0, index), joint, ...joints0.slice(index)]
  let links = project.links.filter(
    (l) =>
      !(
        (l.from === prevRef && l.to === nextRef) ||
        (l.from === nextRef && l.to === prevRef)
      ),
  )
  links = [...links, makeLink(links, prevRef, joint.id)]
  links = [...links, makeLink(links, joint.id, nextRef)]
  return { ...project, joints, links }
}

/** Remove a joint and every link attached to it; reconnects the chain edge if possible. */
export function removeJoint(project: Project, jointId: string): Project {
  const idx = project.joints.findIndex((j) => j.id === jointId)
  if (idx < 0) return project
  const joints = project.joints.filter((j) => j.id !== jointId)
  const prevRef: LinkEndpoint = idx === 0 ? 'base' : project.joints[idx - 1].id
  const nextRef: LinkEndpoint =
    idx === project.joints.length - 1 ? 'ee' : project.joints[idx + 1].id
  const hasEdge = (a: LinkEndpoint, b: LinkEndpoint) =>
    project.links.some(
      (l) => (l.from === a && l.to === b) || (l.from === b && l.to === a),
    )
  const reconnect =
    prevRef !== nextRef &&
    hasEdge(prevRef, jointId) &&
    hasEdge(jointId, nextRef) &&
    !hasEdge(prevRef, nextRef)
  let links = project.links.filter((l) => l.from !== jointId && l.to !== jointId)
  if (reconnect) links = [...links, makeLink(links, prevRef, nextRef)]
  return { ...project, joints, links }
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
    translation(project.tool.offset[0], project.tool.offset[1], project.tool.offset[2]),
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

export function parseProject(text: string): Project {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('Invalid JSON file.')
  }
  if (!data || typeof data !== 'object') throw new Error('Project must be an object.')
  const obj = data as Record<string, unknown>
  if (obj.schemaVersion !== 1) throw new Error('Unsupported project version.')
  if (obj.convention !== 'standard' && obj.convention !== 'craig') {
    throw new Error('Unknown convention (expected "standard" or "craig").')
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

  const isEndpoint = (v: unknown): v is LinkEndpoint =>
    typeof v === 'string' && (v === 'base' || v === 'ee' || ids.has(v))

  let links: Link[]
  if (obj.links === undefined) {
    // Migration: older projects had implicit chain links.
    links = defaultLinksFor(joints)
  } else {
    if (!Array.isArray(obj.links)) throw new Error('Missing links array.')
    const linkIds = new Set<string>()
    links = obj.links.map((raw, index) => {
      if (!raw || typeof raw !== 'object') throw new Error(`Link ${index + 1} is invalid.`)
      const l = raw as Record<string, unknown>
      if (typeof l.id !== 'string' || l.id.trim() === '') {
        throw new Error(`Link ${index + 1} has no id.`)
      }
      if (linkIds.has(l.id)) throw new Error(`Duplicate link id "${l.id}".`)
      linkIds.add(l.id)
      if (!isEndpoint(l.from) || !isEndpoint(l.to)) {
        throw new Error(`Link ${l.id} references an unknown endpoint.`)
      }
      return { id: l.id, from: l.from, to: l.to }
    })
  }

  const toolRaw = obj.tool as Record<string, unknown> | undefined
  if (!toolRaw || !isVec3(toolRaw.offset)) throw new Error('Missing tool offset.')
  return {
    schemaVersion: 1,
    convention: obj.convention,
    joints,
    links,
    tool: { offset: toolRaw.offset },
  }
}
