import { describe, expect, it } from 'vitest'
import { anglesFromAxis, axisFromAngles, sameDirection, type AxisAngles } from './axes'

const directions: [number, number, number][] = [
  [0, 0, 1],
  [1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0.3, -0.5, 0.7],
  [-0.8, 0.1, 0.4],
]

describe('axis angles', () => {
  it('round-trips arbitrary directions through the canonical angles', () => {
    for (const dir of directions) {
      const angles = anglesFromAxis(dir)
      expect(sameDirection(axisFromAngles(angles), dir)).toBe(true)
    }
  })

  it('applies rotations about X, then Y, then Z', () => {
    const rx: AxisAngles = [Math.PI / 2, 0, 0]
    expect(sameDirection(axisFromAngles(rx), [0, -1, 0])).toBe(true)
    const ry: AxisAngles = [0, Math.PI / 2, 0]
    expect(sameDirection(axisFromAngles(ry), [1, 0, 0])).toBe(true)
    const rz: AxisAngles = [0.5, 0.4, Math.PI / 2]
    expect(sameDirection(axisFromAngles(rz), axisFromAngles([0.5, 0.4, 0]))).toBe(false)
  })

  it('returns the canonical Z direction for a zero vector', () => {
    expect(sameDirection(axisFromAngles(anglesFromAxis([0, 0, 0])), [0, 0, 1])).toBe(true)
  })
})
