import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Color, Vector3 } from 'three'
import { useAppStore, type ViewName } from '../store'
import { sketchFK, type Project } from '../domain/sketch'
import type { Vec3 } from '../domain/math'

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

export function CameraRig() {
  const viewRequest = useAppStore((s) => s.viewRequest)
  const project = useAppStore((s) => s.project)
  const q = useAppStore((s) => s.q)
  const camera = useThree((s) => s.camera)
  const rawControls = useThree((s) => s.controls)
  const controls = rawControls as unknown as ControlsLike | null
  const lastNonce = useRef(0)
  const anim = useRef<{
    fromPos: Vector3
    toPos: Vector3
    fromTarget: Vector3
    toTarget: Vector3
    start: number
  } | null>(null)

  useEffect(() => {
    if (!viewRequest || !controls) return
    if (viewRequest.nonce === lastNonce.current) return
    lastNonce.current = viewRequest.nonce
    const { center, radius } = modelBounds(project, q)
    const target = new Vector3(center[0], center[2], -center[1])
    const dist = radius * 2.5 + 0.6
    const { phi, theta } = VIEW_ANGLES[viewRequest.view]
    const offset = new Vector3(
      Math.sin(phi) * Math.sin(theta),
      Math.cos(phi),
      Math.sin(phi) * Math.cos(theta),
    ).multiplyScalar(dist)
    anim.current = {
      fromPos: camera.position.clone(),
      toPos: target.clone().add(offset),
      fromTarget: controls.target.clone(),
      toTarget: target,
      start: performance.now(),
    }
  }, [viewRequest, project, q, camera, controls])

  useFrame(() => {
    const a = anim.current
    if (!a || !controls) return
    const t = Math.min(1, (performance.now() - a.start) / 380)
    const k = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
    camera.position.lerpVectors(a.fromPos, a.toPos, k)
    controls.target.lerpVectors(a.fromTarget, a.toTarget, k)
    controls.update()
    if (t >= 1) anim.current = null
  })

  return null
}

/** Renders the current 3D view on a white background and downloads it as JPEG. */
export function SnapshotBridge() {
  const snapshot = useAppStore((s) => s.snapshotNonce)
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  const last = useRef(0)

  useEffect(() => {
    if (!snapshot || snapshot === last.current) return
    last.current = snapshot
    const previous = scene.background
    scene.background = new Color('#ffffff')
    gl.render(scene, camera)
    const dataUrl = gl.domElement.toDataURL('image/jpeg', 0.92)
    scene.background = previous
    gl.render(scene, camera)
    const a = document.createElement('a')
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
    a.href = dataUrl
    a.download = `junto-view-${stamp}.jpg`
    a.click()
  }, [snapshot, gl, scene, camera])

  return null
}
