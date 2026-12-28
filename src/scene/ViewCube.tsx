import { GizmoHelper, GizmoViewcube } from '@react-three/drei'

/**
 * CAD-style orientation cube (Onshape / Fusion convention): click a face for
 * an orthographic view, an edge or corner for diagonal views. Rendered in the
 * top-right `.view-cube-slot` of the view cluster defined in ViewOptions.
 */
export function ViewCube() {
  return (
    <GizmoHelper alignment="top-right" margin={[58, 58]}>
      <group scale={0.9}>
        <GizmoViewcube
          color="#eef2ef"
          hoverColor="#cfe0fb"
          textColor="#172c34"
          strokeColor="#172c34"
          opacity={1}
          font="700 28px Barlow, Arial, sans-serif"
        />
      </group>
    </GizmoHelper>
  )
}
