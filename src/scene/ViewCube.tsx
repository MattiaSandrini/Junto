import { GizmoHelper, GizmoViewcube } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { useAppStore } from '../store'

/**
 * CAD-style orientation cube (Onshape / Fusion convention): click a face for
 * an orthographic view, an edge or corner for diagonal views. Sits inside the
 * `.view-cube-slot` of the view cluster defined in ViewOptions; the Canvas
 * layout moves that slot left to clear the project controls.
 */
export function ViewCube() {
  const layout = useAppStore((s) => s.layout)
  const width = useThree((s) => s.size.width)
  const isCanvas = layout === 'canvas'
  const margin: [number, number] = !isCanvas
    ? [58, 58]
    : width <= 760
      ? [32, 80]
      : width <= 980
        ? [212, 36]
        : [216, 40]
  return (
    <GizmoHelper alignment="top-right" margin={margin}>
      <group scale={isCanvas ? (width <= 980 ? 0.4 : 0.5) : 0.9}>
        <GizmoViewcube
          color="#fbfcf7"
          hoverColor="#d9f24b"
          textColor="#141814"
          strokeColor="#141814"
          opacity={1}
          font="700 28px Archivo, Arial, sans-serif"
        />
      </group>
    </GizmoHelper>
  )
}
