import { useEffect, useRef, useState } from 'react'
import { useThree, type ThreeEvent } from '@react-three/fiber'
import { Matrix4, Plane, Raycaster, Vector2, Vector3, type Group } from 'three'
import { dot, mul, rotationFromRpy, rotationX, rotationY, rotationZ, rpyFromRotation, type Mat4, type Vec3 } from '../domain/math'
import type { PoseProp } from './transform'

type RingAxis = 'x' | 'y' | 'z'

const RING_AXES: {
  name: RingAxis
  color: string
  rotation: [number, number, number]
  vec: Vec3
}[] = [
  { name: 'x', color: '#e5484d', rotation: [0, Math.PI / 2, 0], vec: [1, 0, 0] },
  { name: 'y', color: '#46a758', rotation: [-Math.PI / 2, 0, 0], vec: [0, 1, 0] },
  { name: 'z', color: '#3e8bed', rotation: [0, 0, 0], vec: [0, 0, 1] },
]

const RADIUS = 0.34
const STEP = Math.PI / 12 // 15° per notch, matching the joint rings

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

interface DragState {
  axis: RingAxis
  startRpy: Vec3
  lastAngle: number
  total: number
}

/**
 * Rotation rings around a frame whose orientation is stored as RPY.
 * Dragging a ring rotates about the frame's own local X/Y/Z axis in 15°
 * steps; the ring frame is frozen at drag start so the live rotation does
 * not cancel the measured pointer delta.
 */
export function OrientationGizmo({
  rpy,
  pose,
  onChange,
}: {
  rpy: Vec3
  pose: PoseProp
  onChange: (rpy: Vec3) => void
}) {
  const groupRef = useRef<Group>(null)
  const [hover, setHover] = useState<RingAxis | null>(null)
  const [dragging, setDragging] = useState<RingAxis | null>(null)
  const dragRef = useRef<DragState | null>(null)
  const startWorldRef = useRef<Matrix4 | null>(null)
  const raycaster = useRef(new Raycaster())
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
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
    const world = frozenAtStart && startWorldRef.current ? startWorldRef.current : g.matrixWorld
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
    if (g) {
      g.updateMatrixWorld(true)
      startWorldRef.current = g.matrixWorld.clone()
    }
    dragRef.current = {
      axis: ringAxis,
      startRpy: [...rpy] as Vec3,
      lastAngle: angleOf(p, ringAxis),
      total: 0,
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
      const p = localHit(e.clientX, e.clientY, d.axis, true)
      if (!p) return
      const ang = angleOf(p, d.axis)
      let delta = ang - d.lastAngle
      while (delta > Math.PI) delta -= Math.PI * 2
      while (delta < -Math.PI) delta += Math.PI * 2
      d.total += delta
      d.lastAngle = ang
      const snapped = Math.round(d.total / STEP) * STEP
      const startR = rotationFromRpy(d.startRpy)
      const next = mul(startR, axisRotation(d.axis, snapped))
      onChangeRef.current(rpyFromRotation(next))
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
  }, [dragging, controls, gl, camera])

  return (
    <group ref={groupRef} position={pose.position} quaternion={pose.quaternion}>
      {RING_AXES.map((ring) => {
        const lit = dragging === ring.name || hover === ring.name
        return (
          <group key={ring.name}>
            <mesh rotation={ring.rotation} renderOrder={30}>
              <torusGeometry args={[RADIUS, 0.011, 10, 72]} />
              <meshBasicMaterial
                color={ring.color}
                transparent
                opacity={lit ? 1 : 0.82}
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
              <torusGeometry args={[RADIUS, 0.055, 8, 48]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}
