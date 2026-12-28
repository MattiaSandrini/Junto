import { useEffect, useRef, useState } from 'react'
import { useThree, type ThreeEvent } from '@react-three/fiber'
import { Matrix4, Plane, Raycaster, Vector2, Vector3, type Group } from 'three'
import {
  dot,
  mul,
  rotationFromRpy,
  rotationX,
  rotationY,
  rotationZ,
  rpyFromRotation,
  type Mat4,
  type Vec3,
} from '../domain/math'
import type { PoseProp } from './transform'
import { SCENE } from './palette'

export type RingAxis = 'x' | 'y' | 'z'

const RING_AXES: {
  name: RingAxis
  color: string
  rotation: [number, number, number]
  vec: Vec3
}[] = [
  { name: 'x', color: SCENE.axisX, rotation: [0, Math.PI / 2, 0], vec: [1, 0, 0] },
  { name: 'y', color: SCENE.axisY, rotation: [-Math.PI / 2, 0, 0], vec: [0, 1, 0] },
  { name: 'z', color: SCENE.axisZ, rotation: [0, 0, 0], vec: [0, 0, 1] },
]

export function ringVector(axis: RingAxis): Vec3 {
  return RING_AXES.find((r) => r.name === axis)!.vec
}

function basisFor(axis: RingAxis): [Vec3, Vec3] {
  if (axis === 'x') return [[0, 1, 0], [0, 0, 1]]
  if (axis === 'y') return [[0, 0, 1], [1, 0, 0]]
  return [[1, 0, 0], [0, 1, 0]]
}

function axisRotation(axis: RingAxis, angle: number): Mat4 {
  if (axis === 'x') return rotationX(angle)
  if (axis === 'y') return rotationY(angle)
  return rotationZ(angle)
}

/** Apply a rotation about a local ring axis to an RPY orientation. */
export function rotateRpyAboutLocalAxis(
  rpy: Vec3,
  ringAxis: RingAxis,
  angle: number,
): Vec3 {
  const startR = rotationFromRpy(rpy)
  return rpyFromRotation(mul(startR, axisRotation(ringAxis, angle)))
}

interface DragState<T> {
  axis: RingAxis
  lastAngle: number
  total: number
  start: T
}

interface RotationRingsProps<T> {
  pose: PoseProp
  radius: number
  step: number
  /** Keep the drag plane in the world pose captured at pointerdown. */
  freezeFrame?: boolean
  tube?: number
  hitTube?: number
  idleOpacity?: number
  /** Snapshot of the edited value at pointerdown. */
  start: (axis: RingAxis) => T
  /** Called with the snapped accumulated angle while dragging. */
  onRotate: (axis: RingAxis, snappedAngle: number, start: T) => void
}

/**
 * Shared CAD-style XYZ rotation rings. The caller supplies the value
 * snapshot and the rotation command; the component owns raycasting,
 * pointer capture, camera-control locking and the ring visuals.
 */
export function RotationRings<T>({
  pose,
  radius,
  step,
  freezeFrame = false,
  tube = 0.011,
  hitTube = 0.055,
  idleOpacity = 0.62,
  start,
  onRotate,
}: RotationRingsProps<T>) {
  const groupRef = useRef<Group>(null)
  const [hover, setHover] = useState<RingAxis | null>(null)
  const [dragging, setDragging] = useState<RingAxis | null>(null)
  const dragRef = useRef<DragState<T> | null>(null)
  const startWorldRef = useRef<Matrix4 | null>(null)
  const raycaster = useRef(new Raycaster())
  const onRotateRef = useRef(onRotate)
  onRotateRef.current = onRotate
  const camera = useThree((s) => s.camera)
  const gl = useThree((s) => s.gl)
  const rawControls = useThree((s) => s.controls)
  const controls = rawControls as unknown as { enabled: boolean } | null

  const localHit = (
    clientX: number,
    clientY: number,
    ringAxis: RingAxis,
    frozenAtStart = false,
  ): Vec3 | null => {
    const g = groupRef.current
    if (!g) return null
    const rect = gl.domElement.getBoundingClientRect()
    const ndc = new Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    )
    raycaster.current.setFromCamera(ndc, camera)
    const ring = RING_AXES.find((r) => r.name === ringAxis)!
    g.updateMatrixWorld(true)
    const world =
      freezeFrame && frozenAtStart && startWorldRef.current
        ? startWorldRef.current
        : g.matrixWorld
    const centerW = new Vector3().setFromMatrixPosition(world)
    const axisW = new Vector3(ring.vec[0], ring.vec[1], ring.vec[2])
      .transformDirection(world)
      .normalize()
    const plane = new Plane().setFromNormalAndCoplanarPoint(axisW, centerW)
    const hit = raycaster.current.ray.intersectPlane(plane, new Vector3())
    if (!hit) return null
    const local = hit.clone().applyMatrix4(world.clone().invert())
    return [local.x, local.y, local.z]
  }

  const angleOf = (p: Vec3, ringAxis: RingAxis): number => {
    const [u, v] = basisFor(ringAxis)
    return Math.atan2(dot(p, v), dot(p, u))
  }

  const startDrag = (ringAxis: RingAxis, e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation()
    e.nativeEvent.preventDefault()
    const p = localHit(e.nativeEvent.clientX, e.nativeEvent.clientY, ringAxis)
    if (!p) return
    const g = groupRef.current
    if (g && freezeFrame) {
      g.updateMatrixWorld(true)
      startWorldRef.current = g.matrixWorld.clone()
    }
    dragRef.current = {
      axis: ringAxis,
      lastAngle: angleOf(p, ringAxis),
      total: 0,
      start: start(ringAxis),
    }
    setDragging(ringAxis)
  }

  useEffect(() => {
    if (!dragging) return
    if (controls) controls.enabled = false
    gl.domElement.style.cursor = 'grabbing'
    const move = (e: PointerEvent) => {
      const d = dragRef.current
      if (!d) return
      const p = localHit(e.clientX, e.clientY, d.axis, freezeFrame)
      if (!p) return
      const ang = angleOf(p, d.axis)
      let delta = ang - d.lastAngle
      while (delta > Math.PI) delta -= Math.PI * 2
      while (delta < -Math.PI) delta += Math.PI * 2
      d.total += delta
      d.lastAngle = ang
      const snapped = Math.round(d.total / step) * step
      onRotateRef.current(d.axis, snapped, d.start)
    }
    const up = () => {
      dragRef.current = null
      startWorldRef.current = null
      setDragging(null)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      if (controls) controls.enabled = true
      gl.domElement.style.cursor = ''
    }
  }, [dragging, controls, gl, camera, freezeFrame, step])

  return (
    <group ref={groupRef} position={pose.position} quaternion={pose.quaternion}>
      {RING_AXES.map((ring) => {
        const lit = dragging === ring.name || hover === ring.name
        return (
          <group key={ring.name}>
            <mesh rotation={ring.rotation} renderOrder={30}>
              <torusGeometry args={[radius, tube, 10, 72]} />
              <meshBasicMaterial
                color={ring.color}
                transparent
                opacity={lit ? 1 : idleOpacity}
                depthTest={false}
              />
            </mesh>
            <mesh
              rotation={ring.rotation}
              renderOrder={31}
              onPointerDown={(e) => startDrag(ring.name, e)}
              onPointerOver={(e) => {
                e.stopPropagation()
                if (!dragging) setHover(ring.name)
              }}
              onPointerOut={() => setHover((h) => (h === ring.name ? null : h))}
              onContextMenu={(e) => {
                e.stopPropagation()
                e.nativeEvent.preventDefault()
              }}
            >
              <torusGeometry args={[radius, hitTube, 8, 48]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}
