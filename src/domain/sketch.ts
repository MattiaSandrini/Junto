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

export interface Project {
  schemaVersion: 1
  convention: DHConvention
  joints: Joint[]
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

export function createPreset(name: PresetName): Project {
  switch (name) {
    case '2R planar':
      return {
        schemaVersion: 1,
        convention: 'standard',
        joints: [
          mk('2r-j1', 'revolute', [0, 0, 0], [0, 0, 1]),
          mk('2r-j2', 'revolute', [0.6, 0, 0], [0, 0, 1]),
        ],
        tool: { offset: [0.5, 0, 0] },
      }
    case '3R spatial':
      return {
        schemaVersion: 1,
        convention: 'standard',
        joints: [
          mk('3r-j1', 'revolute', [0, 0, 0], [0, 0, 1]),
          mk('3r-j2', 'revolute', [0, 0, 0.45], [0, 1, 0]),
          mk('3r-j3', 'revolute', [0.5, 0, 0], [0, 0, 1]),
        ],
        tool: { offset: [0.45, 0, 0] },
      }
    case 'SCARA':
      return {
        schemaVersion: 1,
        convention: 'standard',
        joints: [
          mk('scara-j1', 'revolute', [0, 0, 0], [0, 0, 1]),
          mk('scara-j2', 'revolute', [0.55, 0, 0], [0, 0, 1]),
          mk('scara-j3', 'prismatic', [0.45, 0, 0], [0, 0, 1]),
        ],
        tool: { offset: [0, 0, -0.15] },
      }
  }
}

/**
 * Insert `joint` into the serial chain right after the joint at `parentIndex`
 * (-1 attaches to the base frame, i.e. inserts at the front). Joints that
 * follow the insertion point keep their local mount values and therefore
 * become children of the new joint.
 */
export function insertJoint(project: Project, parentIndex: number, joint: Joint): Project {
  const raw = parentIndex + 1
  const index = Math.max(0, Math.min(project.joints.length, raw))
  const joints = [...project.joints.slice(0, index), joint, ...project.joints.slice(index)]
  return { ...project, joints }
}

export function nextJointId(project: Project): string {
  let n = 1
  while (project.joints.some((j) => j.id === `j${n}`)) n++
  return `j${n}`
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
  const toolRaw = obj.tool as Record<string, unknown> | undefined
  if (!toolRaw || !isVec3(toolRaw.offset)) throw new Error('Missing tool offset.')
  return {
    schemaVersion: 1,
    convention: obj.convention,
    joints,
    tool: { offset: toolRaw.offset },
  }
}
