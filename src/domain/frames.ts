import {
  decomposeDH,
  dhTransform,
  wrapAngle,
  type DHParams,
} from './dh'
import {
  add,
  column,
  cross,
  dot,
  identity,
  invertRigid,
  length,
  mul,
  normalize,
  originOf,
  rotationFromRpy,
  scale,
  sub,
  translation,
  type Mat4,
  type Vec3,
} from './math'
import {
  defaultFramesFor,
  sketchFK,
  type Frame,
  type Project,
  type SketchPose,
} from './sketch'

export const FRAME_TOL_ANGLE = 1e-3
export const FRAME_TOL_DIST = 1e-3

const SUBSCRIPTS = ['₀', '₁', '₂', '₃', '₄', '₅', '₆', '₇', '₈', '₉']

export function subscript(n: number): string {
  return String(n)
    .split('')
    .map((c) => SUBSCRIPTS[Number(c)] ?? c)
    .join('')
}

/* ------------------------------------------------------------------ */
/* Rotation helpers (R = Rz(rz) * Ry(ry) * Rx(rx))                     */
/* ------------------------------------------------------------------ */

export { rotationFromRpy } from './math'

export function rpyFromRotation(m: Mat4): Vec3 {
  const r20 = Math.max(-1, Math.min(1, m[8]))
  const ry = Math.asin(-r20)
  const cy = Math.cos(ry)
  let rx: number
  let rz: number
  if (Math.abs(cy) > 1e-8) {
    rx = Math.atan2(m[9], m[10])
    rz = Math.atan2(m[4], m[0])
  } else {
    // Gimbal lock: choose rx = 0 and put the whole angle into rz.
    rx = 0
    rz = Math.atan2(-m[1], m[5])
  }
  return [wrapAngle(rx), wrapAngle(ry), wrapAngle(rz)]
}

function localMatrixOf(frame: Pick<Frame, 'position' | 'rpy'>): Mat4 {
  return mul(translation(frame.position[0], frame.position[1], frame.position[2]), rotationFromRpy(frame.rpy))
}

/* ------------------------------------------------------------------ */
/* Frame ordering and world poses                                      */
/* ------------------------------------------------------------------ */

const SUBSCRIPT_DIGITS = '₀₁₂₃₄₅₆₇₈₉'

/** Frame display name: base is F_b, joints use F with a subscript number (F₁, Fₙ). */
export function frameLabel(index: number): string {
  if (index === 0) return 'F_b'
  return (
    'F' +
    String(index)
      .split('')
      .map((c) => SUBSCRIPT_DIGITS[Number(c)] ?? c)
      .join('')
  )
}

/** Frames in chain order: F_b (base) followed by F₁..Fₙ aligned with the joints. */
export function orderedFrames(project: Project): Frame[] {
  const defaults = defaultFramesFor(project.joints)
  const base = project.frames.find((f) => f.jointId === null) ?? defaults[0]
  return [
    base,
    ...project.joints.map((joint, index) => {
      return (
        project.frames.find((f) => f.jointId === joint.id) ??
        defaults[index + 1]
      )
    }),
  ]
}

export interface FramePose {
  frame: Frame
  index: number
  label: string
  world: Mat4
}

export const DH_BASE_FRAME_ID = 'frame-dh-base'

/** Canonical DH frame F0 on joint 1 (origin on joint 1, z along joint 1, x perpendicular). */
export function implicitBaseWorldPose(fk: SketchPose): Mat4 {
  const lines = jointLines(fk)
  if (lines.length === 0) return identity()
  return frameFromXZ(lines[0].p, perpendicularTo(lines[0].z), lines[0].z)
}

/** F0 local pose relative to joint 1's proximal frame (canonical unless edited). */
export function frame0LocalPose(
  project: Project,
  fk: SketchPose,
): { position: Vec3; rpy: Vec3 } {
  const j1 = fk.joints[0]
  if (!j1) return { position: [0, 0, 0], rpy: [0, 0, 0] }
  if (project.frame0) {
    return {
      position: [project.frame0.position[0], project.frame0.position[1], project.frame0.position[2]],
      rpy: [project.frame0.rpy[0], project.frame0.rpy[1], project.frame0.rpy[2]],
    }
  }
  return localPoseFromWorld(implicitBaseWorldPose(fk), j1.proximal)
}

/** F0 world pose: local pose attached to joint 1's proximal frame. */
export function frame0WorldPose(project: Project, fk: SketchPose): Mat4 {
  const j1 = fk.joints[0]
  if (!j1) return identity()
  return mul(j1.proximal, localMatrixOf(frame0LocalPose(project, fk)))
}

/** Canonical local pose of F0 from a solved frame set. */
export function canonicalFrame0Local(
  project: Project,
  q: Record<string, number>,
): { position: Vec3; rpy: Vec3 } | null {
  const fk = sketchFK(project, q)
  if (!fk.joints[0]) return null
  return localPoseFromWorld(implicitBaseWorldPose(fk), fk.joints[0].proximal)
}

export function frameWorldPoses(project: Project, fk: SketchPose): FramePose[] {
  const frames = orderedFrames(project)
  const baseWorld = implicitBaseWorldPose(fk)
  return frames.map((frame, index) => {
    const support = index === 0 ? identity() : fk.joints[index - 1].distal
    const world = index === 0 ? baseWorld : mul(support, localMatrixOf(frame))
    return {
      frame,
      index,
      label: frameLabel(index),
      world,
    }
  })
}

export function supportWorldForFrameIndex(fk: SketchPose, index: number): Mat4 {
  return index === 0 ? identity() : fk.joints[index - 1].distal
}

export function localPoseFromWorld(
  world: Mat4,
  support: Mat4,
): { position: Vec3; rpy: Vec3 } {
  const local = mul(invertRigid(support), world)
  return { position: originOf(local), rpy: rpyFromRotation(local) }
}

/* ------------------------------------------------------------------ */
/* Geometry helpers for canonical frames / candidates                  */
/* ------------------------------------------------------------------ */

interface Line {
  p: Vec3
  z: Vec3
}

interface CommonNormal {
  foot1: Vec3
  foot2: Vec3
  dir: Vec3
  distance: number
  parallel: boolean
}

function jointLines(fk: SketchPose): Line[] {
  return fk.joints.map((jp) => ({
    p: originOf(jp.proximal),
    z: normalize(column(jp.proximal, 2)),
  }))
}

function perpendicularTo(z: Vec3, hint: Vec3 = [1, 0, 0]): Vec3 {
  const h = sub(hint, scale(z, dot(hint, z)))
  if (length(h) > 1e-8) return normalize(h)
  const fallback: Vec3 = Math.abs(z[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]
  return normalize(cross(z, fallback))
}

function commonNormal(l1: Line, l2: Line): CommonNormal {
  const w = sub(l2.p, l1.p)
  const b = dot(l1.z, l2.z)
  const d = dot(l1.z, w)
  const e = dot(l2.z, w)
  const denom = 1 - b * b
  if (denom > 1e-8) {
    const s = (d - b * e) / denom
    const t = (b * d - e) / denom
    const foot1 = add(l1.p, scale(l1.z, s))
    const foot2 = add(l2.p, scale(l2.z, t))
    const diff = sub(foot2, foot1)
    const dist = length(diff)
    const dir = dist > 1e-8 ? scale(diff, 1 / dist) : normalize(cross(l1.z, l2.z))
    return { foot1, foot2, dir, distance: dist, parallel: false }
  }
  // Parallel (including anti-parallel) axes: any common perpendicular works.
  const along = scale(l1.z, dot(w, l1.z))
  const perp = sub(w, along)
  const dist = length(perp)
  const foot1 = l1.p
  const foot2 = add(l1.p, perp)
  const dir = dist > 1e-8 ? scale(perp, 1 / dist) : perpendicularTo(l1.z)
  return { foot1, foot2, dir, distance: dist, parallel: true }
}

function frameFromXZ(origin: Vec3, x: Vec3, z: Vec3): Mat4 {
  const zz = normalize(z)
  let xx = sub(x, scale(zz, dot(x, zz)))
  if (length(xx) < 1e-8) xx = perpendicularTo(zz)
  xx = normalize(xx)
  const yy = cross(zz, xx)
  return [
    xx[0], yy[0], zz[0], origin[0],
    xx[1], yy[1], zz[1], origin[1],
    xx[2], yy[2], zz[2], origin[2],
    0, 0, 0, 1,
  ]
}

/* ------------------------------------------------------------------ */
/* Canonical frame solution                                            */
/* ------------------------------------------------------------------ */

export function canonicalFrameWorldPoses(
  project: Project,
  q: Record<string, number>,
): Mat4[] {
  const fk = sketchFK(project, q)
  const n = project.joints.length
  if (n === 0) return [identity()]
  const lines = jointLines(fk)

  // F0: z0 along joint 1, origin on joint 1, x0 any perpendicular.
  const f0 = frameFromXZ(lines[0].p, perpendicularTo(lines[0].z), lines[0].z)
  const poses: Mat4[] = [f0]

  // F1..F(n-1): z_i along joint i+1, origin at the common-normal foot on
  // joint i+1, x_i along the common normal coming from joint i.
  for (let i = 1; i < n; i++) {
    const cn = commonNormal(lines[i - 1], lines[i])
    poses.push(frameFromXZ(cn.foot2, cn.dir, lines[i].z))
  }

  // Fn: free frame placed at the tool origin by default. x_n follows the
  // perpendicular offset from F(n-1), z_n mirrors the tool axis when present.
  const prev = poses[n - 1]
  const zPrev = normalize(column(prev, 2))
  const oPrev = originOf(prev)
  const target = fk.eeOrigin
  const diff = sub(target, oPrev)
  const perp = sub(diff, scale(zPrev, dot(diff, zPrev)))
  const xN = length(perp) > 1e-7 ? normalize(perp) : perpendicularTo(zPrev, column(prev, 0))
  // Fn belongs to the last joint: its z axis follows the last joint axis.
  poses.push(frameFromXZ(target, xN, zPrev))
  return poses
}

export function canonicalFrameLocals(
  project: Project,
  q: Record<string, number>,
): { position: Vec3; rpy: Vec3 }[] {
  const fk = sketchFK(project, q)
  const worlds = canonicalFrameWorldPoses(project, q)
  return worlds.map((world, index) => localPoseFromWorld(world, supportWorldForFrameIndex(fk, index)))
}

export interface FrameCandidate {
  id: string
  label: string
  world: Mat4
  local: { position: Vec3; rpy: Vec3 }
}

function samePose(a: Mat4, b: Mat4): boolean {
  let max = 0
  for (let i = 0; i < 12; i++) if (i !== 3 && i !== 7 && i !== 11) max = Math.max(max, Math.abs(a[i] - b[i]))
  for (let i = 0; i < 3; i++) max = Math.max(max, Math.abs(a[3 + i * 4] - b[3 + i * 4]))
  return max < 1e-5
}

export function frameCandidates(
  project: Project,
  q: Record<string, number>,
  frameIndex: number,
): FrameCandidate[] {
  const fk = sketchFK(project, q)
  const worlds = canonicalFrameWorldPoses(project, q)
  const world = worlds[frameIndex]
  if (!world) return []
  const support = supportWorldForFrameIndex(fk, frameIndex)
  const local = localPoseFromWorld(world, support)
  const n = project.joints.length
  const canonicalLabel =
    frameIndex === 0
      ? 'DH base frame'
      : frameIndex === n
        ? project.eePlaced
          ? 'DH end-effector'
          : 'DH last frame'
        : 'DH common normal'
  const currentWorld =
    frameWorldPoses(project, fk)[frameIndex]?.world ?? world
  const out: FrameCandidate[] = []
  if (!samePose(world, currentWorld)) {
    out.push({ id: 'canonical', label: canonicalLabel, world, local })
  }
  const supportWorld = support
  const supportLocal = localPoseFromWorld(supportWorld, support)
  if (!samePose(world, supportWorld) && !samePose(supportWorld, currentWorld)) {
    out.push({
      id: 'support',
      label: frameIndex === 0 ? 'World origin' : `Joint ${frameIndex} frame`,
      world: supportWorld,
      local: supportLocal,
    })
  }
  return out
}

/* ------------------------------------------------------------------ */
/* Validation and DH extraction                                        */
/* ------------------------------------------------------------------ */

export interface FrameRule {
  code: string
  ok: boolean
  text: string
}

export interface FrameStatus extends FramePose {
  jointId: string | null
  rules: FrameRule[]
  valid: boolean
}

export interface FrameRow {
  index: number
  params: DHParams
  transform: Mat4
  dh: Mat4
  residual: Mat4
  residualNorm: number
  residualAngle: number
}

export interface FramesAnalysis {
  /** F_b anchored base reference plus F1..Fn (kept for rendering/back-compat). */
  frames: FrameStatus[]
  /** Editable DH base frame F0 on joint 1. */
  frame0: FrameStatus
  table: FrameRow[]
  validCount: number
  invalidCount: number
  cumulative: Mat4
  cumulativeResidual: Mat4
  cumulativeResidualNorm: number
  cumulativeResidualAngle: number
  ghostEe: Mat4 | null
}

function rotationAngle(m: Mat4): number {
  const tr = m[0] + m[5] + m[10]
  const c = Math.max(-1, Math.min(1, (tr - 1) / 2))
  return Math.acos(c)
}

function perpendicularDistance(point: Vec3, linePoint: Vec3, dir: Vec3): number {
  const diff = sub(point, linePoint)
  return length(sub(diff, scale(dir, dot(diff, dir))))
}

export function analyseFrames(
  project: Project,
  q: Record<string, number>,
): FramesAnalysis {
  const fk = sketchFK(project, q)
  const poses = frameWorldPoses(project, fk)
  const lines = jointLines(fk)
  const n = project.joints.length

  const local0 = frame0LocalPose(project, fk)
  const frame0: FrameStatus = {
    frame: {
      id: DH_BASE_FRAME_ID,
      jointId: null,
      position: local0.position,
      rpy: local0.rpy,
    },
    index: 0,
    label: 'F₀',
    world: frame0WorldPose(project, fk),
    jointId: null,
    rules: [],
    valid: true,
  }
  // DH chain frames: F0 followed by F1..Fn (poses[0] is the anchored F_b reference).
  const chainPoses = [frame0, ...poses.slice(1)]
  const statuses: FrameStatus[] = poses.map((p) => ({
    ...p,
    jointId: p.frame.jointId,
    rules: [],
    valid: true,
  }))

  const origins = chainPoses.map((p) => originOf(p.world))
  const axesX = chainPoses.map((p) => normalize(column(p.world, 0)))
  const axesZ = chainPoses.map((p) => normalize(column(p.world, 2)))

  const push = (status: FrameStatus, code: string, ok: boolean, text: string) => {
    status.rules.push({ code, ok, text })
  }

  const axisWord = (jointIndex: number) =>
    project.joints[jointIndex]?.type === 'revolute' ? 'rotation axis' : 'axis'

  // F0: z0 along joint 1 rotation axis, origin on that axis.
  if (n > 0) {
    const j1 = lines[0]
    const aligned0 = dot(axesZ[0], j1.z) >= Math.cos(FRAME_TOL_ANGLE)
    push(
      frame0,
      'z0.aligned',
      aligned0,
      `z${subscript(0)} aligned with joint 1 ${axisWord(0)}`,
    )
    push(
      frame0,
      'z0.axis',
      aligned0 && perpendicularDistance(origins[0], j1.p, j1.z) <= FRAME_TOL_DIST,
      `z${subscript(0)} lies on joint 1 ${axisWord(0)}`,
    )
  }

  // F1..F(n-1): z_k along joint k+1 rotation axis (same positive direction),
  // origin on that axis.
  for (let k = 1; k < n; k++) {
    const jl = lines[k]
    const aligned = dot(axesZ[k], jl.z) >= Math.cos(FRAME_TOL_ANGLE)
    push(
      statuses[k],
      `z${k}.aligned`,
      aligned,
      `z${subscript(k)} aligned with joint ${k + 1} ${axisWord(k)}`,
    )
    const onAxis =
      aligned && perpendicularDistance(origins[k], jl.p, jl.z) <= FRAME_TOL_DIST
    push(
      statuses[k],
      `z${k}.axis`,
      onAxis,
      `z${subscript(k)} lies on joint ${k + 1} ${axisWord(k)}`,
    )
  }
  // Fn is the frame on the last joint: its z axis follows the last joint
  // rotation/translation axis (same positive direction).
  if (n > 0) {
    const last = lines[n - 1]
    const alignedLast = dot(axesZ[n], last.z) >= Math.cos(FRAME_TOL_ANGLE)
    push(
      statuses[n],
      `z${n}.aligned`,
      alignedLast,
      `z${subscript(n)} aligned with joint ${n} ${axisWord(n - 1)}`,
    )
  }
  for (let i = 1; i <= n; i++) {
    const x = axesX[i]
    const zPrev = axesZ[i - 1]
    const zCur = axesZ[i]
    const perpPrev = Math.abs(dot(x, zPrev)) <= FRAME_TOL_ANGLE
    const perpCur = Math.abs(dot(x, zCur)) <= FRAME_TOL_ANGLE
    push(statuses[i], `x${i}.prev`, perpPrev, `x${subscript(i)} ⟂ z${subscript(i - 1)}`)
    push(statuses[i], `x${i}.cur`, perpCur, `x${subscript(i)} ⟂ z${subscript(i)}`)
    const w = cross(zPrev, x)
    const wl = length(w)
    const diff = sub(origins[i], origins[i - 1])
    const onNormal =
      wl > 1e-8 && Math.abs(dot(diff, scale(w, 1 / wl))) <= FRAME_TOL_DIST
    push(statuses[i], `origin${i}.normal`, onNormal, `origin${subscript(i)} on the common normal`)
  }

  for (const status of [...statuses, frame0]) {
    status.valid = status.rules.every((r) => r.ok)
  }

  const table: FrameRow[] = []
  const chain: DHParams[] = []
  for (let i = 1; i <= n; i++) {
    const transform = mul(invertRigid(chainPoses[i - 1].world), chainPoses[i].world)
    const params = decomposeDH(transform)
    const dh = dhTransform(params)
    const residual = mul(invertRigid(dh), transform)
    table.push({
      index: i,
      params,
      transform,
      dh,
      residual,
      residualNorm: length(originOf(residual)),
      residualAngle: rotationAngle(residual),
    })
    chain.push(params)
  }

  let cumulative = identity()
  for (const params of chain) cumulative = mul(cumulative, dhTransform(params))
  const actualRel = mul(invertRigid(chainPoses[0].world), chainPoses[n].world)
  const cumulativeResidual = mul(invertRigid(cumulative), actualRel)

  let ghostEe: Mat4 | null = null
  if (project.eePlaced) {
    const toolInFn = mul(invertRigid(chainPoses[n].world), fk.ee)
    ghostEe = mul(mul(chainPoses[0].world, cumulative), toolInFn)
  }

  const checked = [frame0, ...statuses.filter((s) => s.jointId !== null)]
  const validCount = checked.filter((s) => s.valid).length
  return {
    frames: statuses,
    frame0,
    table,
    validCount,
    invalidCount: checked.length - validCount,
    cumulative,
    cumulativeResidual,
    cumulativeResidualNorm: length(originOf(cumulativeResidual)),
    cumulativeResidualAngle: rotationAngle(cumulativeResidual),
    ghostEe,
  }
}
