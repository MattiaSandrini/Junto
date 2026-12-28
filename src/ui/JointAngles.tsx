import { useEffect, useRef, useState } from 'react'
import type { Vec3 } from '../domain/math'
import { anglesFromAxis, axisFromAngles, sameDirection, type AxisAngles } from '../domain/axes'
import { NumInput } from './NumInput'

const AXIS_FIELDS = ['RX', 'RY', 'RZ'] as const

/**
 * Editable X/Y/Z rotation angles (degrees) for a joint or link axis.
 * Keeps a local angle tuple so a non-zero RZ survives while editing; external
 * changes (e.g. dragging the 3D rings) reset the tuple from the axis vector.
 */
export function JointAngles({
  axis,
  onChange,
}: {
  axis: Vec3
  onChange: (axis: Vec3) => void
}) {
  const [angles, setAngles] = useState<AxisAngles>(() => anglesFromAxis(axis))
  const anglesRef = useRef(angles)
  anglesRef.current = angles

  useEffect(() => {
    const predicted = axisFromAngles(anglesRef.current)
    if (sameDirection(predicted, axis)) return
    const next = anglesFromAxis(axis)
    anglesRef.current = next
    setAngles(next)
  }, [axis])

  const setAngle = (index: 0 | 1 | 2, deg: number) => {
    const next: AxisAngles = [anglesRef.current[0], anglesRef.current[1], anglesRef.current[2]]
    next[index] = (deg * Math.PI) / 180
    anglesRef.current = next
    setAngles(next)
    onChange(axisFromAngles(next))
  }

  return (
    <div className="vec3">
      {AXIS_FIELDS.map((label, i) => (
        <label key={label} className="field">
          <span className={`axis-tag axis-${['x', 'y', 'z'][i]}`}>{label}°</span>
          <NumInput
            value={(angles[i] * 180) / Math.PI}
            step={5}
            onChange={(n) => setAngle(i as 0 | 1 | 2, n)}
          />
        </label>
      ))}
    </div>
  )
}
