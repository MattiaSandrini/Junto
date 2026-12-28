import { GizmoHelper, GizmoViewcube } from '@react-three/drei'

/**
 * CAD-style orientation cube (Onshape / Fusion convention): click a face for
 * an orthographic view, an edge or corner for diagonal views. Sits inside the
 * framed `.view-dock` card defined in ViewOptions.
 */
export function ViewCube() {
  return (
    <GizmoHelper alignment="bottom-right" margin={[85, 126]}>
      <group scale={1.25}>
        <GizmoViewcube
          color="#e5e7eb"
          hoverColor="#ff8a3d"
          textColor="#0f172a"
          strokeColor="#64748b"
          opacity={1}
          font="700 19px Inter, Arial, sans-serif"
        />
      </group>
    </GizmoHelper>
  )
}
