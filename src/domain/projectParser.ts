import { jointMountLift } from './attach'
import {
  approxEqualVec,
  dot,
  identity,
  invertRigid,
  length,
  normalize,
  scale,
  sub,
  transformDirection,
  transformPoint,
  type Vec3,
} from './math'
import {
  defaultFramesFor,
  defaultLinksFor,
  sketchFK,
  type Frame,
  type Frame0Pose,
  type Joint,
  type Link,
  type Project,
} from './sketch'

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
/**
 * True when a joint sits directly on the base plate: its offset is exactly the
 * mount lift along its own axis. A legacy base -> joint link is then just the
 * mount, not a beam.
 */
function isBaseMounted(joint: Joint): boolean {
  const lift = jointMountLift(joint.type)
  const ax = normalize(joint.axis)
  return approxEqualVec(joint.offset, [ax[0] * lift, ax[1] * lift, ax[2] * lift], 1e-9)
}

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
    if (raw.from === 'base') {
      const target = projectBase.joints.find((j) => j.id === raw.to)
      if (target && isBaseMounted(target)) continue
    }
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
