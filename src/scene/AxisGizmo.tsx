import { useEffect, useRef, useState } from 'react'
import { useThree, type ThreeEvent } from '@react-three/fiber'
import { Plane, Raycaster, Vector2, Vector3, type Group } from 'three'
import { cross, dot, normalize, type Vec3 } from '../domain/math'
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
const STEP = Math.PI / 12
const SNAP_COS = Math.cos((5 * Math.PI) / 180)
const CANDIDATES: Vec3[] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
]

function basisFor(axis: RingAxis): [Vec3, Vec3] {
  if (axis === 'x') return [[0, 1, 0], [0, 0, 1]]
  if (axis === 'y') return [[0, 0, 1], [1, 0, 0]]
  return [[1, 0, 0], [0, 1, 0]]
}

function rotateAround(v: Vec3, k: Vec3, angle: number): Vec3 {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  const kv = dot(k, v) * (1 - c)
  const cx = cross(k, v)
  return [
    v[0] * c + cx[0] * s + k[0] * kv,
    v[1] * c + cx[1] * s + k[1] * kv,
    v[2] * c + cx[2] * s + k[2] * kv,
  ]
}

function softSnap(v: Vec3): Vec3 {
  const n = normalize(v)
  let best = -Infinity
  let chosen: Vec3 = n
  for (const c of CANDIDATES) {
    const d = dot(n, c)
    if (d > best) {
      best = d
      chosen = c
    }
  }
  return best > SNAP_COS ? normalize(chosen) : n
}

interface DragState {
  axis: RingAxis
  startAxis: Vec3
  lastAngle: number
  total: number
}

/**
 * CAD-style rotation rings around the selected object (local frame X/Y/Z).
 * Dragging a ring rotates the given axis vector in 15° steps, snapping to
 * the frame axes when close. Used for joints (axis in parent frame) and the
 * end effector (tool offset direction in the last-joint frame).
 */
export function AxisGizmo({
  axis,
  pose,
  onChange,
}: {
  axis: Vec3
  pose: PoseProp
  onChange: (axis: Vec3) => void
}) {
  const groupRef = useRef<Group>(null)
  const [hover, setHover] = useState<RingAxis | null>(null)
  const [dragging, setDragging] = useState<RingAxis | null>(null)
  const dragRef = useRef<DragState | null>(null)
  const raycaster = useRef(new Raycaster())
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  const camera = useThree((s) => s.camera)
  const gl = useThree((s) => s.gl)
  const rawControls = useThree((s) => s.controls)
  const controls = rawControls as unknown as { enabled: boolean } | null

  const localHit = (clientX: number, clientY: number, ringAxis: RingAxis): Vec3 | null => {
    const g = groupRef.current
    if (!g) return null
    const rect = gl.domElement.getBoundingClientRect()
    const ndc = new Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    )
    raycaster.current.setFromCamera(ndc, camera)
    const ring = RING_AXES.find((r) => r.name === ringAxis)!
    const centerW = g.localToWorld(new Vector3(0, 0, 0))
    const axisW = new Vector3(ring.vec[0], ring.vec[1], ring.vec[2])
      .transformDirection(g.matrixWorld)
      .normalize()
    const plane = new Plane().setFromNormalAndCoplanarPoint(axisW, centerW)
    const hit = raycaster.current.ray.intersectPlane(plane, new Vector3())
    if (!hit) return null
    const local = g.worldToLocal(hit.clone())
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
    dragRef.current = {
      axis: ringAxis,
      startAxis: normalize(axis),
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
      const p = localHit(e.clientX, e.clientY, d.axis)
      if (!p) return
      const ang = angleOf(p, d.axis)
      let delta = ang - d.lastAngle
      while (delta > Math.PI) delta -= Math.PI * 2
      while (delta < -Math.PI) delta += Math.PI * 2
      d.total += delta
      d.lastAngle = ang
      const snapped = Math.round(d.total / STEP) * STEP
      const ringVec = RING_AXES.find((r) => r.name === d.axis)!.vec
      onChangeRef.current(softSnap(rotateAround(d.startAxis, ringVec, snapped)))
    }
    const up = () => {
      dragRef.current = null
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
