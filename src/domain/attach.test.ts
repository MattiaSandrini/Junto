import { describe, expect, it } from 'vitest'
import { baseTop, jointMountLift, prismaticFace, revoluteCap, revoluteSide } from './attach'
import { approxEqualVec } from './math'

describe('attach surfaces', () => {
  it('revolute caps sit on the joint axis', () => {
    const top = revoluteCap('top', 0.7)
    expect(approxEqualVec(top.offset, [0, 0, 0.12], 1e-12)).toBe(true)
    expect(approxEqualVec(top.axis, [0, 0, 1], 1e-12)).toBe(true)
    const bottom = revoluteCap('bottom', -1.2)
    expect(approxEqualVec(bottom.offset, [0, 0, -0.12], 1e-12)).toBe(true)
    expect(approxEqualVec(bottom.axis, [0, 0, -1], 1e-12)).toBe(true)
  })

  it('revolute side snaps to 45° and compensates the joint angle', () => {
    const q = Math.PI / 2
    const hit = revoluteSide([0.2, 0.01, 0.03], q)
    expect(approxEqualVec(hit.offset, [0, -0.085, 0], 1e-12)).toBe(true)
    expect(approxEqualVec(hit.axis, [0, -1, 0], 1e-12)).toBe(true)
  })

  it('prismatic face snaps to the dominant face center', () => {
    expect(prismaticFace([0.2, 0.01, 0.05])).toEqual({ offset: [0.09, 0, 0], axis: [1, 0, 0] })
    expect(prismaticFace([-0.01, -0.3, 0.02])).toEqual({ offset: [0, -0.09, 0], axis: [0, -1, 0] })
    expect(prismaticFace([0.01, 0.02, 0.5])).toEqual({ offset: [0, 0, 0.1], axis: [0, 0, 1] })
    expect(prismaticFace([0.0, 0.0, -0.4])).toEqual({ offset: [0, 0, -0.1], axis: [0, 0, -1] })
  })

  it('base top is the world frame origin with a z axis', () => {
    expect(baseTop()).toEqual({ offset: [0, 0, 0], axis: [0, 0, 1] })
  })

  it('joints mounted on the base are lifted by their body height', () => {
    // Revolute cylinder rests on the plate: origin at +0.12 (= half height).
    expect(jointMountLift('revolute')).toBe(0.12)
    // Prismatic block is the fixed mount: origin at +0.10 (= block half height).
    expect(jointMountLift('prismatic')).toBe(0.1)
  })
})
