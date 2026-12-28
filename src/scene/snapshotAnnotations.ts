import {
  column,
  normalize,
  originOf,
  transformPoint,
  type Mat4,
  type Vec3,
} from '../domain/math'
import {
  linkFrame,
  sketchFK,
  type Project,
  type SketchPose,
} from '../domain/sketch'
import { frameLabel } from '../domain/frames'
import { linkLabel } from '../ui/format'

export interface ScreenPoint {
  x: number
  y: number
  z?: number
}

export type ProjectPoint = (p: Vec3) => ScreenPoint

const AXIS_COLORS = ['#dc2626', '#16a34a', '#2563eb'] as const
const ROT_COLOR = '#7c3aed'
const PRI_COLOR = '#0369a1'
const LINK_COLOR = '#1f2937'
const LABEL_TEXT = '#111827'
const IDENTITY_MAT: Mat4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]

/** Dense chains get symbol-only on-image tags and a clean parameter table below. */
export function isCompactProject(project: Project): boolean {
  return project.joints.length + project.links.length > 6
}

interface PendingLabel {
  text: string
  x: number
  y: number
  color: string
  box: 'gap' | 'halo'
  anchor?: ScreenPoint
}

interface PendingName {
  text: string
  x: number
  y: number
  from: ScreenPoint
}

function fmtNum(value: number, digits = 2): string {
  const s = value.toFixed(digits)
  return s.replace(/\.?0+$/, '') || '0'
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rr = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + rr, y)
  ctx.lineTo(x + w - rr, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr)
  ctx.lineTo(x + w, y + h - rr)
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h)
  ctx.lineTo(x + rr, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr)
  ctx.lineTo(x, y + rr)
  ctx.quadraticCurveTo(x, y, x + rr, y)
  ctx.closePath()
}

function strokePolyline(
  ctx: CanvasRenderingContext2D,
  pts: ScreenPoint[],
  color: string,
  width: number,
  scale: number,
  halo = true,
) {
  if (pts.length < 2) return
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  if (halo) {
    ctx.beginPath()
    ctx.moveTo(pts[0].x, pts[0].y)
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y)
    ctx.strokeStyle = 'rgba(255,255,255,0.96)'
    ctx.lineWidth = width + 4.2 * scale
    ctx.stroke()
  }
  ctx.beginPath()
  ctx.moveTo(pts[0].x, pts[0].y)
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y)
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.stroke()
}

function fillArrowHead(
  ctx: CanvasRenderingContext2D,
  tip: ScreenPoint,
  from: ScreenPoint,
  size: number,
  color: string,
  halo = true,
) {
  const dx = tip.x - from.x
  const dy = tip.y - from.y
  const d = Math.hypot(dx, dy)
  if (d < 1e-3) return
  const ux = dx / d
  const uy = dy / d
  const px = -uy
  const py = ux
  const draw = (s: number, fill: string) => {
    const base = { x: tip.x - ux * s, y: tip.y - uy * s }
    ctx.beginPath()
    ctx.moveTo(tip.x, tip.y)
    ctx.lineTo(base.x + px * s * 0.52, base.y + py * s * 0.52)
    ctx.lineTo(base.x - px * s * 0.52, base.y - py * s * 0.52)
    ctx.closePath()
    ctx.fillStyle = fill
    ctx.fill()
  }
  if (halo) draw(size * 1.28, 'rgba(255,255,255,0.96)')
  draw(size, color)
}

function haloText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  fontSize: number,
  scale: number,
  weight = 700,
  align: CanvasTextAlign = 'center',
) {
  ctx.font = `${weight} ${fontSize}px Inter, Arial, sans-serif`
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = 'rgba(255,255,255,0.97)'
  ctx.lineWidth = 5.2 * scale
  ctx.strokeText(text, x, y)
  ctx.fillStyle = color
  ctx.fillText(text, x, y)
}

function drawLink(
  ctx: CanvasRenderingContext2D,
  project: ProjectPoint,
  a3: Vec3,
  b3: Vec3,
  label: string,
  scale: number,
  labels: PendingLabel[],
  compact: boolean,
) {
  const a = project(a3)
  const b = project(b3)
  const dx = b.x - a.x
  const dy = b.y - a.y
  const dl = Math.hypot(dx, dy)
  if (dl < 6 * scale) return
  const ux = dx / dl
  const uy = dy / dl
  let nx = -uy
  let ny = ux
  if (ny > 0) {
    nx = -nx
    ny = -ny
  }
  const off = (compact ? 28 : 34) * scale
  const pa = { x: a.x + nx * off, y: a.y + ny * off }
  const pb = { x: b.x + nx * off, y: b.y + ny * off }

  // thin extension lines from the beam end points
  strokePolyline(
    ctx,
    [
      { x: a.x + nx * 5 * scale, y: a.y + ny * 5 * scale },
      { x: pa.x + nx * 5 * scale, y: pa.y + ny * 5 * scale },
    ],
    '#94a3b8',
    (compact ? 1.2 : 1.5) * scale,
    scale,
    !compact,
  )
  strokePolyline(
    ctx,
    [
      { x: b.x + nx * 5 * scale, y: b.y + ny * 5 * scale },
      { x: pb.x + nx * 5 * scale, y: pb.y + ny * 5 * scale },
    ],
    '#94a3b8',
    (compact ? 1.2 : 1.5) * scale,
    scale,
    !compact,
  )
  // dimension line with outward arrowheads touching the extension lines
  strokePolyline(ctx, [pa, pb], LINK_COLOR, (compact ? 1.9 : 2.2) * scale, scale, !compact)
  fillArrowHead(
    ctx,
    pa,
    { x: pa.x + ux * 2, y: pa.y + uy * 2 },
    (compact ? 8 : 9.5) * scale,
    LINK_COLOR,
    !compact,
  )
  fillArrowHead(
    ctx,
    pb,
    { x: pb.x - ux * 2, y: pb.y - uy * 2 },
    (compact ? 8 : 9.5) * scale,
    LINK_COLOR,
    !compact,
  )

  labels.push({
    text: label,
    x: (pa.x + pb.x) / 2,
    y: (pa.y + pb.y) / 2,
    color: LINK_COLOR,
    box: 'gap',
    anchor: { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 },
  })
}

function drawFrame(
  ctx: CanvasRenderingContext2D,
  mat: Mat4,
  label: string,
  project: ProjectPoint,
  scale: number,
  axisLen: number,
  names: PendingName[],
  centerScreen: ScreenPoint,
  compact: boolean,
) {
  const o = originOf(mat)
  const origin = project(o)
  const axisLetters = ['x', 'y', 'z']
  for (let i = 0; i < 3; i++) {
    const dir = normalize(column(mat, i as 0 | 1 | 2))
    const tip3: Vec3 = [
      o[0] + dir[0] * axisLen,
      o[1] + dir[1] * axisLen,
      o[2] + dir[2] * axisLen,
    ]
    const tip = project(tip3)
    const color = AXIS_COLORS[i]
    strokePolyline(ctx, [origin, tip], color, (compact ? 2 : 2.9) * scale, scale, !compact)
    fillArrowHead(ctx, tip, origin, (compact ? 6.4 : 8.5) * scale, color, !compact)
    if (!compact) {
      haloText(
        ctx,
        axisLetters[i],
        tip.x + (tip.x - origin.x) * 0.22 + 5 * scale,
        tip.y + (tip.y - origin.y) * 0.22,
        color,
        10 * scale,
        scale,
        800,
      )
    }
  }
  ctx.beginPath()
  ctx.arc(origin.x, origin.y, 2.8 * scale, 0, Math.PI * 2)
  ctx.fillStyle = '#ffffff'
  ctx.fill()
  ctx.strokeStyle = '#111827'
  ctx.lineWidth = 1.5 * scale
  ctx.stroke()

  let dx = origin.x - centerScreen.x
  let dy = origin.y - centerScreen.y
  const dl = Math.hypot(dx, dy)
  if (dl > 1e-3) {
    dx /= dl
    dy /= dl
  } else {
    dx = 1
    dy = -1
  }
  names.push({
    text: label,
    x: origin.x + dx * 36 * scale,
    y: origin.y + dy * 30 * scale,
    from: origin,
  })
}

function drawNames(
  ctx: CanvasRenderingContext2D,
  names: PendingName[],
  scale: number,
  compact: boolean,
): Rect[] {
  const rects: Rect[] = []
  for (const n of names) {
    const fs = (compact ? 11.5 : 13) * scale
    ctx.font = `800 ${fs}px Inter, Arial, sans-serif`
    const tw = ctx.measureText(n.text).width
    const dx = n.x - n.from.x
    const dy = n.y - n.from.y
    const dl = Math.hypot(dx, dy) || 1
    const lx = n.x - (dx / dl) * (tw / 2 + 5 * scale)
    const ly = n.y - (dy / dl) * (tw / 2 + 5 * scale)
    strokePolyline(ctx, [n.from, { x: lx, y: ly }], '#94a3b8', (compact ? 1.2 : 1.4) * scale, scale, !compact)
    haloText(ctx, n.text, n.x, n.y, '#111827', fs, scale, 800)
    rects.push({
      left: n.x - tw / 2 - 3 * scale,
      top: n.y - fs / 2 - 3 * scale,
      right: n.x + tw / 2 + 3 * scale,
      bottom: n.y + fs / 2 + 3 * scale,
    })
  }
  return rects
}

function drawRevolute(
  ctx: CanvasRenderingContext2D,
  jointMat: Mat4,
  qValue: number,
  index: number,
  project: ProjectPoint,
  scale: number,
  labels: PendingLabel[],
  compact: boolean,
) {
  const o = originOf(jointMat)
  const u = normalize(column(jointMat, 0))
  const v = normalize(column(jointMat, 1))
  const r = compact ? 0.132 : 0.175
  const steps = 32
  const startAngle = -0.55
  const sweep = 2.35
  const pts3: Vec3[] = []
  for (let k = 0; k <= steps; k++) {
    const a = startAngle + (sweep * k) / steps
    const c = Math.cos(a)
    const s = Math.sin(a)
    pts3.push([
      o[0] + r * (c * u[0] + s * v[0]),
      o[1] + r * (c * u[1] + s * v[1]),
      o[2] + r * (c * u[2] + s * v[2]),
    ])
  }
  const pts = pts3.map(project)
  strokePolyline(ctx, pts, ROT_COLOR, (compact ? 2.5 : 3.2) * scale, scale, !compact)
  // double-headed motion arrow
  fillArrowHead(
    ctx,
    pts[pts.length - 1],
    pts[pts.length - 2],
    (compact ? 8.5 : 12) * scale,
    ROT_COLOR,
    !compact,
  )
  fillArrowHead(ctx, pts[0], pts[1], (compact ? 8.5 : 12) * scale, ROT_COLOR, !compact)
  const center = project(o)
  ctx.beginPath()
  ctx.arc(center.x, center.y, (compact ? 3.2 : 4) * scale, 0, Math.PI * 2)
  ctx.fillStyle = ROT_COLOR
  ctx.fill()

  const mid = project(pts3[Math.floor(steps / 2)])
  let dx = mid.x - center.x
  let dy = mid.y - center.y
  const dl = Math.hypot(dx, dy)
  if (dl > 1e-3) {
    dx /= dl
    dy /= dl
  } else {
    dx = 0.6
    dy = -0.8
  }
  const deg = Math.round((qValue * 180) / Math.PI)
  const label = compact ? `θ${index + 1}` : `θ${index + 1} = ${deg}°`
  labels.push({
    text: label,
    x: mid.x + dx * (compact ? 38 : 54) * scale,
    y: mid.y + dy * (compact ? 38 : 54) * scale,
    color: ROT_COLOR,
    box: 'halo',
    anchor: mid,
  })
}

function drawPrismatic(
  ctx: CanvasRenderingContext2D,
  jointMat: Mat4,
  qValue: number,
  index: number,
  project: ProjectPoint,
  scale: number,
  labels: PendingLabel[],
  compact: boolean,
) {
  const o = originOf(jointMat)
  const a = normalize(column(jointMat, 2))
  const axisStart: Vec3 = [o[0] - a[0] * 0.33, o[1] - a[1] * 0.33, o[2] - a[2] * 0.33]
  const axisEnd: Vec3 = [o[0] + a[0] * 0.43, o[1] + a[1] * 0.43, o[2] + a[2] * 0.43]
  const s0 = project(axisStart)
  const s1 = project(axisEnd)
  const dx = s1.x - s0.x
  const dy = s1.y - s0.y
  const dl = Math.hypot(dx, dy) || 1
  const ux = dx / dl
  const uy = dy / dl
  let nx = -uy
  let ny = ux
  if (nx < 0 || (Math.abs(nx) < 0.05 && ny > 0)) {
    nx = -nx
    ny = -ny
  }
  const off = (compact ? 30 : 36) * scale
  const p0 = { x: s0.x + nx * off, y: s0.y + ny * off }
  const p1 = { x: s1.x + nx * off, y: s1.y + ny * off }
  strokePolyline(ctx, [s0, p0], '#7dd3fc', (compact ? 1.3 : 1.6) * scale, scale, !compact)
  strokePolyline(ctx, [s1, p1], '#7dd3fc', (compact ? 1.3 : 1.6) * scale, scale, !compact)
  strokePolyline(ctx, [p0, p1], PRI_COLOR, (compact ? 2.5 : 3.1) * scale, scale, !compact)
  // double-headed prismatic direction arrow
  fillArrowHead(ctx, p0, p1, (compact ? 9 : 13) * scale, PRI_COLOR, !compact)
  fillArrowHead(ctx, p1, p0, (compact ? 9 : 13) * scale, PRI_COLOR, !compact)
  const sign = qValue >= 0 ? '+' : '−'
  const label = compact ? `d${index + 1}` : `d${index + 1} = ${sign}${fmtNum(Math.abs(qValue), 2)}`
  labels.push({
    text: label,
    x: p0.x + nx * (compact ? 36 : 46) * scale,
    y: p0.y + ny * (compact ? 36 : 46) * scale,
    color: PRI_COLOR,
    box: 'halo',
    anchor: p0,
  })
}

interface Rect {
  left: number
  top: number
  right: number
  bottom: number
}

function overlaps(a: Rect, b: Rect, pad: number): boolean {
  return !(
    a.right + pad <= b.left ||
    a.left - pad >= b.right ||
    a.bottom + pad <= b.top ||
    a.top - pad >= b.bottom
  )
}

function drawLabels(
  ctx: CanvasRenderingContext2D,
  labels: PendingLabel[],
  scale: number,
  reserved: Rect[],
  compact: boolean,
  centerScreen: ScreenPoint,
  contentHeight: number,
) {
  const placed: Rect[] = [...reserved]
  const pad = (compact ? 5 : 4) * scale
  const maxW = ctx.canvas.width
  const maxH = contentHeight
  for (const p of labels) {
    const fs = (compact ? 13 : 14.5) * scale
    ctx.font = `700 ${fs}px Inter, Arial, sans-serif`
    const tw = ctx.measureText(p.text).width
    const w = compact ? tw + 12 * scale : p.box === 'gap' ? tw + 12 * scale : tw + 8 * scale
    const h = compact ? fs + 7 * scale : fs + (p.box === 'gap' ? 8 * scale : 6 * scale)
    const stepY = h + 5 * scale
    const stepX = Math.min(36 * scale, w * 0.55)
    // In compact mode labels can slide further out along the radial direction
    // from the model centre to reach clean whitespace.
    let ax = p.x - centerScreen.x
    let ay = p.y - centerScreen.y
    const al = Math.hypot(ax, ay) || 1
    ax /= al
    ay /= al
    const candidates: [number, number][] = [
      [0, 0],
      [0, -stepY],
      [0, stepY],
      [stepX, -stepY * 0.7],
      [-stepX, -stepY * 0.7],
      [stepX, stepY * 0.7],
      [-stepX, stepY * 0.7],
      [0, -2 * stepY],
      [0, 2 * stepY],
      [stepX, 0],
      [-stepX, 0],
    ]
    if (compact) {
      // ring search around the anchor, biased toward the model exterior
      const rx = w * 0.72 + 4 * scale
      const ry = h + 4 * scale
      const baseAngle = Math.atan2(ay, ax)
      const dirs: number[] = []
      for (let k = 0; k < 16; k++) {
        const sign = k % 2 === 0 ? 1 : -1
        dirs.push(baseAngle + sign * Math.ceil(k / 2) * (Math.PI / 8))
      }
      for (let ring = 1; ring <= 5; ring++) {
        for (const ang of dirs) {
          candidates.push([
            Math.cos(ang) * rx * ring * 1.25,
            Math.sin(ang) * ry * ring * 1.15,
          ])
        }
      }
    }
    const buildRect = (ix: number, iy: number): Rect | null => {
      const cx = Math.max(w / 2 + 3 * scale, Math.min(maxW - w / 2 - 3 * scale, p.x + ix))
      const cy = Math.max(h / 2 + 3 * scale, Math.min(maxH - h / 2 - 3 * scale, p.y + iy))
      if (
        (ix !== 0 || iy !== 0) &&
        (cx !== p.x + ix || cy !== p.y + iy)
      ) {
        return null
      }
      return {
        left: cx - w / 2,
        top: cy - h / 2,
        right: cx + w / 2,
        bottom: cy + h / 2,
      }
    }
    const overlapArea = (a: Rect, b: Rect): number => {
      const x = Math.min(a.right, b.right + pad) - Math.max(a.left, b.left - pad)
      const y = Math.min(a.bottom, b.bottom + pad) - Math.max(a.top, b.top - pad)
      return x > 0 && y > 0 ? x * y : 0
    }
    let chosen = { x: p.x, y: p.y }
    let chosenRect: Rect | null = null
    let bestFallback: { x: number; y: number; rect: Rect; score: number } | null = null
    for (const [ox, oy] of candidates) {
      const rect = buildRect(ox, oy)
      if (!rect) continue
      if (!placed.some((r) => overlaps(rect, r, pad))) {
        chosen = { x: (rect.left + rect.right) / 2, y: (rect.top + rect.bottom) / 2 }
        chosenRect = rect
        break
      }
      if (compact) {
        const score = placed.reduce((sum, r) => sum + overlapArea(rect, r), 0)
        if (!bestFallback || score < bestFallback.score) {
          bestFallback = {
            x: (rect.left + rect.right) / 2,
            y: (rect.top + rect.bottom) / 2,
            rect,
            score,
          }
        }
      }
    }
    if (!chosenRect && bestFallback) {
      chosen = { x: bestFallback.x, y: bestFallback.y }
      chosenRect = bestFallback.rect
    }
    if (chosenRect) placed.push(chosenRect)
    if (compact && p.anchor) {
      const dd = Math.hypot(chosen.x - p.anchor.x, chosen.y - p.anchor.y)
      if (dd > 16 * scale) {
        strokePolyline(ctx, [p.anchor, chosen], p.color, 1.15 * scale, scale, false)
      }
    }
    if (compact) {
      // flat borderless white badge keeps short symbol tags crisp over geometry
      const bw = tw + 12 * scale
      const bh = fs + 7 * scale
      roundRect(ctx, chosen.x - bw / 2, chosen.y - bh / 2, bw, bh, 5 * scale)
      ctx.fillStyle = 'rgba(255,255,255,0.95)'
      ctx.fill()
      ctx.font = `700 ${fs}px Inter, Arial, sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = p.color
      ctx.fillText(p.text, chosen.x, chosen.y + 0.5 * scale)
    } else if (p.box === 'gap') {
      const left = chosen.x - tw / 2 - 6 * scale
      const top = chosen.y - fs / 2 - 4 * scale
      ctx.fillStyle = 'rgba(255,255,255,0.97)'
      ctx.fillRect(left, top, tw + 12 * scale, fs + 8 * scale)
      ctx.font = `700 ${fs}px Inter, Arial, sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = LABEL_TEXT
      ctx.fillText(p.text, chosen.x, chosen.y + 0.5 * scale)
    } else {
      haloText(ctx, p.text, chosen.x, chosen.y + 0.5 * scale, p.color, fs, scale, 700)
    }
  }
}

/**
 * Kinematic-schematic overlay: RGB frames with x/y letters, double-headed
 * motion arrows for revolute/prismatic joints, dark double-arrow link
 * dimensions with the value breaking the line.
 */
export function drawSnapshotAnnotations(
  ctx: CanvasRenderingContext2D,
  scale: number,
  project: ProjectPoint,
  projectData: Project,
  q: Record<string, number>,
  contentHeight = 0,
  fkInput?: SketchPose,
) {
  const viewH = contentHeight > 0 ? contentHeight : ctx.canvas.height
  const fk = fkInput ?? sketchFK(projectData, q)
  const compact = isCompactProject(projectData)
  const labels: PendingLabel[] = []
  const names: PendingName[] = []

  let maxDist = 0.4
  for (const jp of fk.joints) {
    const o = originOf(jp.distal)
    maxDist = Math.max(maxDist, Math.hypot(o[0], o[1], o[2]))
  }
  const eo = fk.eeOrigin
  maxDist = Math.max(maxDist, Math.hypot(eo[0], eo[1], eo[2]))
  const axisLen = compact
    ? Math.min(0.145, Math.max(0.1, maxDist * 0.125))
    : Math.min(0.27, Math.max(0.19, maxDist * 0.27))

  const allOrigins: ScreenPoint[] = []
  if (fk.joints.length === 0) allOrigins.push(project([0, 0, 0]))
  for (const jp of fk.joints) allOrigins.push(project(originOf(jp.distal)))
  allOrigins.push(project(fk.eeOrigin))
  const centerScreen: ScreenPoint = {
    x: allOrigins.reduce((s, pt) => s + pt.x, 0) / allOrigins.length,
    y: allOrigins.reduce((s, pt) => s + pt.y, 0) / allOrigins.length,
  }

  projectData.links.forEach((link, i) => {
    const m = linkFrame(projectData, fk, link)
    if (!m) return
    const start = originOf(m)
    const end = transformPoint(m, [0, 0, link.length])
    const symbol = linkLabel(i + 1)
    const label = compact ? symbol : `${symbol} = ${fmtNum(link.length, 2)}`
    drawLink(ctx, project, start, end, label, scale, labels, compact)
  })

  const firstOrigin = fk.joints.length > 0 ? originOf(fk.joints[0].distal) : null
  const baseCoincident =
    firstOrigin !== null && Math.hypot(firstOrigin[0], firstOrigin[1], firstOrigin[2]) < 0.02
  if (!baseCoincident) {
    drawFrame(ctx, IDENTITY_MAT, frameLabel(0), project, scale, axisLen, names, centerScreen, compact)
  }
  fk.joints.forEach((jp, i) => {
    drawFrame(ctx, jp.distal, frameLabel(i + 1), project, scale, axisLen, names, centerScreen, compact)
  })
  drawFrame(ctx, fk.ee, 'F_e', project, scale, axisLen, names, centerScreen, compact)

  projectData.joints.forEach((joint, i) => {
    const jp = fk.joints[i]
    if (!jp) return
    const qValue = q[joint.id] ?? 0
    if (joint.type === 'revolute') {
      drawRevolute(ctx, jp.proximal, qValue, i, project, scale, labels, compact)
    } else {
      drawPrismatic(ctx, jp.proximal, qValue, i, project, scale, labels, compact)
    }
  })

  const reserved = drawNames(ctx, names, scale, compact)
  drawLabels(ctx, labels, scale, reserved, compact, centerScreen, viewH)
}

/** Footer band: legend bar for small chains, compact parameter table for dense chains. */
export function drawFooter(
  ctx: CanvasRenderingContext2D,
  width: number,
  bandTop: number,
  bandHeight: number,
  scale: number,
  project: Project,
  q: Record<string, number>,
  compact: boolean,
) {
  if (compact) {
    drawCompactTable(ctx, width, bandTop, bandHeight, scale, project, q)
    return
  }
  drawLegendBar(ctx, width, bandTop, bandHeight, scale)
}

function drawLegendBar(
  ctx: CanvasRenderingContext2D,
  width: number,
  bandTop: number,
  bandHeight: number,
  scale: number,
) {
  const items: { kind: 'line' | 'rot' | 'pri' | 'rgb'; label: string }[] = [
    { kind: 'line', label: 'link length L' },
    { kind: 'rot', label: 'revolute θ' },
    { kind: 'pri', label: 'prismatic d' },
    { kind: 'rgb', label: 'frame x/y/z' },
  ]
  const fs = 13.5 * scale
  const iconW = 28 * scale
  const gapIconText = 7 * scale
  const itemGap = 30 * scale
  const padX = 24 * scale
  ctx.font = `600 ${fs}px Inter, Arial, sans-serif`
  const widths = items.map((it) => iconW + gapIconText + ctx.measureText(it.label).width)
  const totalW = padX * 2 + widths.reduce((a, b) => a + b, 0) + itemGap * (items.length - 1)
  const cardH = 42 * scale
  const left = (width - totalW) / 2
  const top = bandTop + (bandHeight - cardH) / 2
  const cy = bandTop + bandHeight / 2

  roundRect(ctx, left, top, totalW, cardH, 12 * scale)
  ctx.fillStyle = '#ffffff'
  ctx.fill()
  ctx.strokeStyle = '#cbd5e1'
  ctx.lineWidth = 1.4 * scale
  ctx.stroke()

  let x = left + padX
  const drawArrowPair = (ax: number, ay: number, bx: number, by: number, color: string) => {
    ctx.strokeStyle = color
    ctx.fillStyle = color
    ctx.lineWidth = 2.4 * scale
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(ax, ay)
    ctx.lineTo(bx, by)
    ctx.stroke()
    for (const [tx, ty, ox, oy] of [
      [ax, ay, bx, by],
      [bx, by, ax, ay],
    ] as const) {
      const ddx = tx - ox
      const ddy = ty - oy
      const dl = Math.hypot(ddx, ddy) || 1
      const ux = ddx / dl
      const uy = ddy / dl
      const px = -uy
      const py = ux
      const sz = 6.5 * scale
      ctx.beginPath()
      ctx.moveTo(tx, ty)
      ctx.lineTo(tx - ux * sz + px * sz * 0.5, ty - uy * sz + py * sz * 0.5)
      ctx.lineTo(tx - ux * sz - px * sz * 0.5, ty - uy * sz - py * sz * 0.5)
      ctx.closePath()
      ctx.fill()
    }
  }

  for (let i = 0; i < items.length; i++) {
    const it = items[i]
    const ix = x + iconW / 2
    if (it.kind === 'line') {
      drawArrowPair(x + 2 * scale, cy, x + iconW - 2 * scale, cy, LINK_COLOR)
    } else if (it.kind === 'rot') {
      const r = 8 * scale
      ctx.strokeStyle = ROT_COLOR
      ctx.fillStyle = ROT_COLOR
      ctx.lineWidth = 2.4 * scale
      ctx.beginPath()
      ctx.arc(ix, cy + 1 * scale, r, Math.PI * 0.15, Math.PI * 1.25)
      ctx.stroke()
      // arrowhead at each end of the little arc
      for (const ang of [Math.PI * 0.15, Math.PI * 1.25]) {
        const ax = ix + r * Math.cos(ang)
        const ay = cy + 1 * scale + r * Math.sin(ang)
        const tang = ang + Math.PI / 2
        const dir = ang === Math.PI * 0.15 ? -1 : 1
        const tx = ax + dir * Math.cos(tang) * 4 * scale
        const ty = ay + dir * Math.sin(tang) * 4 * scale
        ctx.beginPath()
        ctx.moveTo(tx, ty)
        ctx.lineTo(ax - Math.cos(tang) * 4 * scale * dir + Math.sin(tang) * 3 * scale, ay - Math.sin(tang) * 4 * scale * dir - Math.cos(tang) * 3 * scale)
        ctx.lineTo(ax - Math.cos(tang) * 4 * scale * dir - Math.sin(tang) * 3 * scale, ay - Math.sin(tang) * 4 * scale * dir + Math.cos(tang) * 3 * scale)
        ctx.closePath()
        ctx.fill()
      }
    } else if (it.kind === 'pri') {
      drawArrowPair(ix, cy - 11 * scale, ix, cy + 11 * scale, PRI_COLOR)
    } else {
      const ox = ix - 6 * scale
      const oy = cy + 6 * scale
      const cols = AXIS_COLORS
      const ends: [number, number][] = [
        [ix + 9 * scale, cy + 7 * scale],
        [ix + 7 * scale, cy - 7 * scale],
        [ix - 6 * scale, cy - 9 * scale],
      ]
      for (let k = 0; k < 3; k++) {
        ctx.strokeStyle = cols[k]
        ctx.lineWidth = 2.5 * scale
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(ox, oy)
        ctx.lineTo(ends[k][0], ends[k][1])
        ctx.stroke()
      }
    }
    x += iconW + gapIconText
    ctx.font = `600 ${fs}px Inter, Arial, sans-serif`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#334155'
    ctx.fillText(it.label, x, cy + 1 * scale)
    x += ctx.measureText(it.label).width + itemGap
  }
}


function drawCompactTable(
  ctx: CanvasRenderingContext2D,
  width: number,
  bandTop: number,
  bandHeight: number,
  scale: number,
  project: Project,
  q: Record<string, number>,
) {
  const marginX = 56 * scale
  const maxAvail = width - marginX * 2
  const rowH = bandHeight / 3
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, bandTop, width, bandHeight)

  interface Item {
    text: string
    color: string
  }
  interface Row {
    title: string
    items: Item[]
    icon?: 'rgb'
    fs: number
    contentW: number
  }

  const labelFont = 11.5 * scale
  const labelW = 86 * scale
  const gap = 26 * scale
  const baseFont = 15.5 * scale

  const linkItems: Item[] = project.links.map((link, i) => ({
    text: `${linkLabel(i + 1)} = ${fmtNum(link.length, 2)}`,
    color: LINK_COLOR,
  }))
  const jointItems: Item[] = project.joints.map((joint, i) => {
    const v = q[joint.id] ?? 0
    if (joint.type === 'revolute') {
      return { text: `θ${i + 1} = ${Math.round((v * 180) / Math.PI)}°`, color: ROT_COLOR }
    }
    const sign = v >= 0 ? '+' : '−'
    return { text: `d${i + 1} = ${sign}${fmtNum(Math.abs(v), 2)}`, color: PRI_COLOR }
  })
  const frameItems: Item[] = [
    { text: 'F_b base · F₁…Fₙ joints · F_e tool', color: '#475569' },
    { text: 'x red · y green · z blue', color: '#475569' },
  ]

  const defs: { title: string; items: Item[]; icon?: 'rgb' }[] = [
    { title: 'LINKS', items: linkItems },
    { title: 'JOINTS', items: jointItems },
    { title: 'FRAMES', items: frameItems, icon: 'rgb' },
  ]

  const rows: Row[] = defs.map((d) => {
    const iconW = d.icon === 'rgb' ? 26 * scale : 0
    let fs = d.icon ? 14 * scale : baseFont
    const measure = (size: number) => {
      ctx.font = `700 ${size}px Inter, Arial, sans-serif`
      let total = 0
      d.items.forEach((it, i) => {
        total += ctx.measureText(it.text).width + (i < d.items.length - 1 ? gap : 0)
      })
      return total
    }
    let contentW = measure(fs)
    while (contentW > maxAvail - labelW - iconW && fs > 10.5 * scale) {
      fs -= 0.5 * scale
      contentW = measure(fs)
    }
    return { ...d, fs, contentW: contentW + iconW }
  })
  const maxRowW = Math.max(...rows.map((r) => r.contentW))
  const blockW = labelW + maxRowW
  const left = Math.max(marginX, (width - blockW) / 2)
  const right = left + blockW

  // top hairline across the centered block
  ctx.strokeStyle = '#cbd5e1'
  ctx.lineWidth = 1.2 * scale
  ctx.beginPath()
  ctx.moveTo(left, bandTop + 0.5 * scale)
  ctx.lineTo(right, bandTop + 0.5 * scale)
  ctx.stroke()

  rows.forEach((row, rowIndex) => {
    const cy = bandTop + rowH * (rowIndex + 0.5)
    if (rowIndex > 0) {
      ctx.strokeStyle = '#e2e8f0'
      ctx.lineWidth = 1 * scale
      ctx.beginPath()
      ctx.moveTo(left, bandTop + rowH * rowIndex)
      ctx.lineTo(right, bandTop + rowH * rowIndex)
      ctx.stroke()
    }
    ctx.font = `800 ${labelFont}px Inter, Arial, sans-serif`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#475569'
    ctx.fillText(row.title, left, cy + 0.5 * scale)

    let x = left + labelW
    if (row.icon === 'rgb') {
      const ix = x + 8 * scale
      const iy = cy + 5 * scale
      const ends: [number, number][] = [
        [ix + 10 * scale, cy + 6 * scale],
        [ix + 8 * scale, cy - 7 * scale],
        [ix - 3 * scale, cy - 8 * scale],
      ]
      for (let k = 0; k < 3; k++) {
        ctx.strokeStyle = AXIS_COLORS[k]
        ctx.lineWidth = 2.3 * scale
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(ix, iy)
        ctx.lineTo(ends[k][0], ends[k][1])
        ctx.stroke()
      }
      x += 24 * scale
    }
    ctx.font = `700 ${row.fs}px Inter, Arial, sans-serif`
    for (const it of row.items) {
      ctx.fillStyle = it.color
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      ctx.fillText(it.text, x, cy + 0.5 * scale)
      x += ctx.measureText(it.text).width + gap
    }
  })
}
