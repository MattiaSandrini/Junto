import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Color, Vector2, Vector3 } from 'three'
import { useAppStore, type ViewName } from '../store'
import { sketchFK, type Project } from '../domain/sketch'
import type { Vec3 } from '../domain/math'
import { drawFooter, drawSnapshotAnnotations, type ScreenPoint } from './snapshotAnnotations'
import { addJpegMetadata } from './jpegMetadata'

interface ControlsLike {
  target: Vector3
  update: () => void
}

/**
 * CAD-like named views expressed as OrbitControls spherical angles around the
 * model center. Three.js is y-up; domain is z-up, so domain (x, y, z) maps to
 * three (x, z, -y).
 */
const VIEW_ANGLES: Record<ViewName, { phi: number; theta: number }> = {
  iso: { phi: 0.9553166, theta: Math.PI / 4 },
  top: { phi: 0.0015, theta: 0 },
  bottom: { phi: Math.PI - 0.0015, theta: 0 },
  front: { phi: Math.PI / 2, theta: 0 },
  back: { phi: Math.PI / 2, theta: Math.PI },
  right: { phi: Math.PI / 2, theta: Math.PI / 2 },
  left: { phi: Math.PI / 2, theta: -Math.PI / 2 },
}

function modelBounds(project: Project, q: Record<string, number>): { center: Vec3; radius: number } {
  const fk = sketchFK(project, q)
  const pts: Vec3[] = [[0, 0, 0], ...fk.joints.map((j) => j.origin), fk.eeOrigin]
  const min: Vec3 = [Infinity, Infinity, Infinity]
  const max: Vec3 = [-Infinity, -Infinity, -Infinity]
  for (const p of pts) {
    for (let i = 0; i < 3; i++) {
      min[i] = Math.min(min[i], p[i])
      max[i] = Math.max(max[i], p[i])
    }
  }
  const center: Vec3 = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2]
  let radius = 0.35
  for (const p of pts) {
    radius = Math.max(
      radius,
      Math.hypot(p[0] - center[0], p[1] - center[1], p[2] - center[2]),
    )
  }
  return { center, radius }
}

// Left table stack and right (Frames) column measured in CSS pixels at 1440px:
// the visible viewport is shifted right when only the left stack is present.
const LEFT_STACK_PX = 282
const RIGHT_COLUMN_PX = 356

/** Lateral pixel offset of the free viewport centre relative to the sheet centre. */
function lateralShiftPx(tab: string): number {
  return (LEFT_STACK_PX - (tab === 'frames' ? RIGHT_COLUMN_PX : 0)) / 2
}

/** Pans camera + target sideways so the robot sits in the free viewport centre. */
function applyLateralShift(
  camera: { position: Vector3; fov?: number },
  target: Vector3,
  theta: number,
  dist: number,
  shiftPx: number,
  viewportH: number,
) {
  if (Math.abs(shiftPx) < 0.5 || viewportH < 2) return
  const fov = (camera.fov ?? 45) * (Math.PI / 180)
  const worldPerPx = (2 * dist * Math.tan(fov / 2)) / viewportH
  const right = new Vector3(Math.cos(theta), 0, -Math.sin(theta))
  const shift = right.multiplyScalar(-shiftPx * worldPerPx)
  target.add(shift)
  camera.position.add(shift)
}

export function CameraRig() {
  const viewRequest = useAppStore((s) => s.viewRequest)
  const project = useAppStore((s) => s.project)
  const q = useAppStore((s) => s.q)
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const rawControls = useThree((s) => s.controls)
  const controls = rawControls as unknown as ControlsLike | null
  const invalidate = useThree((s) => s.invalidate)
  const lastNonce = useRef(0)
  const initialFit = useRef(false)
  const anim = useRef<{
    fromPos: Vector3
    toPos: Vector3
    fromTarget: Vector3
    toTarget: Vector3
    start: number
  } | null>(null)
  const sizeRef = useRef(size)
  sizeRef.current = size
  const mountedAt = useRef(performance.now())
  const userStarted = useRef(false)

  const fitIso = () => {
    const c = rawControls as unknown as ControlsLike | null
    const s = sizeRef.current
    if (!c || s.width < 2 || s.height < 2) return
    const state = useAppStore.getState()
    const { center, radius } = modelBounds(state.project, state.q)
    const target = new Vector3(center[0], center[2], -center[1])
    const aspect = Math.max(0.2, s.width / Math.max(1, s.height))
    const layoutFactor = state.activeTab === 'frames' ? 1.38 : 1.15
    const dist = (radius * 2.8 + 0.7) * Math.max(1, 0.98 / aspect) * layoutFactor
    const { phi, theta } = VIEW_ANGLES.iso
    const offset = new Vector3(
      Math.sin(phi) * Math.sin(theta),
      Math.cos(phi),
      Math.sin(phi) * Math.cos(theta),
    ).multiplyScalar(dist)
    camera.position.copy(target).add(offset)
    applyLateralShift(
      camera as unknown as { position: Vector3; fov?: number },
      target,
      theta,
      dist,
      lateralShiftPx(state.activeTab),
      s.height,
    )
    c.target.copy(target)
    c.update()
    invalidate()
  }

  useEffect(() => {
    const c = rawControls as unknown as
      | { addEventListener?: (type: string, fn: () => void) => void; removeEventListener?: (type: string, fn: () => void) => void }
      | null
    if (!c?.addEventListener) return
    const onStart = () => {
      userStarted.current = true
    }
    c.addEventListener('start', onStart)
    return () => c.removeEventListener?.('start', onStart)
  }, [rawControls])

  useEffect(() => {
    if (!viewRequest || !controls) return
    if (viewRequest.nonce === lastNonce.current) return
    lastNonce.current = viewRequest.nonce
    const { center, radius } = modelBounds(project, q)
    const target = new Vector3(center[0], center[2], -center[1])
    const aspect = Math.max(0.2, size.width / Math.max(1, size.height))
    const layoutFactor = useAppStore.getState().activeTab === 'frames' ? 1.38 : 1.15
    const dist = (radius * 2.8 + 0.7) * Math.max(1, 0.98 / aspect) * layoutFactor
    const { phi, theta } = VIEW_ANGLES[viewRequest.view]
    const offset = new Vector3(
      Math.sin(phi) * Math.sin(theta),
      Math.cos(phi),
      Math.sin(phi) * Math.cos(theta),
    ).multiplyScalar(dist)
    const toTarget = target.clone()
    const toPos = target.clone().add(offset)
    const shift = lateralShiftPx(useAppStore.getState().activeTab)
    if (Math.abs(shift) >= 0.5 && size.height >= 2) {
      const fov = ((camera as unknown as { fov?: number }).fov ?? 45) * (Math.PI / 180)
      const worldPerPx = (2 * dist * Math.tan(fov / 2)) / size.height
      const right = new Vector3(Math.cos(theta), 0, -Math.sin(theta))
      const pan = right.multiplyScalar(-shift * worldPerPx)
      toTarget.add(pan)
      toPos.add(pan)
    }
    anim.current = {
      fromPos: camera.position.clone(),
      toPos,
      fromTarget: controls.target.clone(),
      toTarget,
      start: performance.now(),
    }
  }, [viewRequest, project, q, camera, controls, size])

  useEffect(() => {
    if (initialFit.current || !controls) return
    const frame = requestAnimationFrame(() => {
      if (initialFit.current) return
      if (size.width < 2 || size.height < 2) return
      initialFit.current = true
      fitIso()
    })
    return () => cancelAnimationFrame(frame)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controls, project, q, camera, size])

  // Mobile layouts can mount the Canvas before the stage reaches its final
  // height. Re-fit on the first settled size changes unless the user has
  // already started orbiting.
  useEffect(() => {
    if (!initialFit.current) return
    if (userStarted.current) return
    if (performance.now() - mountedAt.current > 2500) return
    fitIso()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size, controls])

  useFrame(() => {
    const a = anim.current
    if (!a || !controls) return
    const t = Math.min(1, (performance.now() - a.start) / 380)
    const k = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
    camera.position.lerpVectors(a.fromPos, a.toPos, k)
    controls.target.lerpVectors(a.fromTarget, a.toTarget, k)
    controls.update()
    if (t >= 1) anim.current = null
    invalidate()
  })

  return null
}

/** Renders the current 3D view on a white background, adds annotation overlays and downloads it as JPEG. */
export function SnapshotBridge() {
  const snapshot = useAppStore((s) => s.snapshotNonce)
  const project = useAppStore((s) => s.project)
  const q = useAppStore((s) => s.q)
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  const snapshotMode = useAppStore((s) => s.snapshotMode)
  const last = useRef(0)

  useEffect(() => {
    if (!snapshot || snapshot === last.current) return
    last.current = snapshot
    const previous = scene.background
    const hidden: { obj: { visible: boolean }; was: boolean }[] = []
    scene.traverse((o) => {
      if (o.name === 'junto-export-hide' && o.visible) {
        hidden.push({ obj: o, was: o.visible })
        o.visible = false
      }
    })
    scene.background = new Color('#ffffff')

    // Export at ~2560 px wide regardless of the on-screen canvas buffer.
    const prevRatio = gl.getPixelRatio()
    const prevSize = gl.getSize(new Vector2())
    const cssW = Math.max(1, gl.domElement.clientWidth)
    const exportRatio = Math.max(1, 3840 / cssW) * prevRatio
    gl.setPixelRatio(exportRatio)
    gl.setSize(prevSize.x, prevSize.y, false)
    gl.render(scene, camera)

    const source = gl.domElement
    const scale = source.width / Math.max(1, source.clientWidth)
    const band = Math.round(70 * scale)
    const out = document.createElement('canvas')
    out.width = source.width
    out.height = source.height + band
    const ctx = out.getContext('2d')
    if (!ctx) {
      scene.background = previous
      for (const h of hidden) h.obj.visible = h.was
      gl.render(scene, camera)
      return
    }
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, out.width, out.height)
    ctx.drawImage(source, 0, 0)
    const projectPoint = (p: Vec3): ScreenPoint => {
      const v = new Vector3(p[0], p[2], -p[1]).project(camera)
      return {
        x: (v.x * 0.5 + 0.5) * source.width,
        y: (-v.y * 0.5 + 0.5) * source.height,
        z: v.z,
      }
    }
    camera.updateMatrixWorld()
    drawSnapshotAnnotations(ctx, scale, projectPoint, project, q, source.height, snapshotMode)
    drawFooter(ctx, out.width, source.height, band, scale, project, q)
    const dataUrl = addJpegMetadata(out.toDataURL('image/jpeg', 0.92), {
      description:
        'Junto - a hands-on 3D lab for learning the Denavit-Hartenberg convention - https://github.com/MattiaSandrini/Junto',
      software: 'Junto (https://github.com/MattiaSandrini/Junto)',
      artist: 'Mattia Sandrini',
      copyright: 'MIT License - https://github.com/MattiaSandrini/Junto',
    })

    gl.setPixelRatio(prevRatio)
    gl.setSize(prevSize.x, prevSize.y, false)
    scene.background = previous
    for (const h of hidden) h.obj.visible = h.was
    gl.render(scene, camera)
    const a = document.createElement('a')
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
    a.href = dataUrl
    a.download = `junto-view-${stamp}.jpg`
    a.click()
  }, [snapshot, gl, scene, camera, project, q, snapshotMode])

  return null
}
