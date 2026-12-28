import { describe, expect, it } from 'vitest'
import {
  createPreset,
  insertJoint,
  parseProject,
  sketchFK,
  type Project,
} from './sketch'
import {
  alignZToAxis,
  approxEqualVec,
  dot,
  length,
  transformPoint,
  type Vec3,
} from './math'

describe('alignZToAxis', () => {
  it('maps z onto the requested axis and stays orthonormal', () => {
    const axes: Vec3[] = [
      [1, 0, 0],
      [0, 1, 0],
      [0, -1, 0],
      [0, 0, -1],
      [1, 1, 1],
      [-0.3, 0.8, 0.5],
    ]
    for (const axis of axes) {
      const R = alignZToAxis(axis)
      const n: Vec3 = [axis[0], axis[1], axis[2]]
      const len = length(n)
      const unit: Vec3 = [n[0] / len, n[1] / len, n[2] / len]
      expect(approxEqualVec(transformPoint(R, [0, 0, 1]), unit, 1e-9)).toBe(true)
      // columns orthonormal
      for (let i = 0; i < 3; i++) {
        const ci: Vec3 = [R[i], R[4 + i], R[8 + i]]
        expect(length(ci)).toBeCloseTo(1, 9)
        for (let j = 0; j < 3; j++) {
          const cj: Vec3 = [R[j], R[4 + j], R[8 + j]]
          expect(dot(ci, cj)).toBeCloseTo(i === j ? 1 : 0, 9)
        }
      }
    }
  })
})

describe('sketchFK', () => {
  it('returns the tool offset when there are no joints', () => {
    const p: Project = {
      schemaVersion: 1,
      convention: 'standard',
      joints: [],
      tool: { offset: [0.1, 0.2, 0.3] },
    }
    const fk = sketchFK(p)
    expect(approxEqualVec(fk.eeOrigin, [0.1, 0.2, 0.3], 1e-12)).toBe(true)
  })

  it('matches the analytic 2R planar forward kinematics', () => {
    const p = createPreset('2R planar')
    const q1 = 0.4
    const q2 = -0.7
    const fk = sketchFK(p, { '2r-j1': q1, '2r-j2': q2 })
    const l1 = 0.6
    const l2 = 0.5
    const expected: Vec3 = [
      l1 * Math.cos(q1) + l2 * Math.cos(q1 + q2),
      l1 * Math.sin(q1) + l2 * Math.sin(q1 + q2),
      0,
    ]
    expect(approxEqualVec(fk.eeOrigin, expected, 1e-12)).toBe(true)
    expect(fk.joints[1].origin[0]).toBeCloseTo(l1 * Math.cos(q1), 12)
    expect(fk.joints[1].origin[1]).toBeCloseTo(l1 * Math.sin(q1), 12)
  })

  it('slides a prismatic joint along its (tilted) axis', () => {
    const p: Project = {
      schemaVersion: 1,
      convention: 'standard',
      joints: [
        {
          id: 'p1',
          type: 'prismatic',
          offset: [0, 0, 0],
          axis: [1, 1, 0],
        },
      ],
      tool: { offset: [0, 0, 0] },
    }
    const fk = sketchFK(p, { p1: 2 })
    const s = Math.SQRT2
    expect(approxEqualVec(fk.eeOrigin, [s, s, 0], 1e-12)).toBe(true)
  })

  it('keeps the tool rigid with the last joint', () => {
    const p = createPreset('SCARA')
    const fk0 = sketchFK(p)
    const fkQ = sketchFK(p, { 'scara-j3': -0.4 })
    const delta: Vec3 = [
      fkQ.eeOrigin[0] - fk0.eeOrigin[0],
      fkQ.eeOrigin[1] - fk0.eeOrigin[1],
      fkQ.eeOrigin[2] - fk0.eeOrigin[2],
    ]
    expect(approxEqualVec(delta, [0, 0, -0.4], 1e-12)).toBe(true)
  })

  it('places the 3R preset joints at their zero-configuration origins', () => {
    const p = createPreset('3R spatial')
    const fk = sketchFK(p)
    expect(approxEqualVec(fk.joints[1].origin, [0, 0, 0.45], 1e-12)).toBe(true)
    expect(approxEqualVec(fk.joints[2].origin, [0.5, 0, 0.45], 1e-12)).toBe(true)
    expect(approxEqualVec(fk.eeOrigin, [0.95, 0, 0.45], 1e-12)).toBe(true)
  })
})


describe('insertJoint', () => {
  const mk = (id: string) => ({
    id,
    type: 'revolute' as const,
    offset: [0, 0, 0] as Vec3,
    axis: [0, 0, 1] as Vec3,
  })

  it('attaches to the base frame', () => {
    const base = createPreset('2R planar')
    const inserted = insertJoint(base, -1, mk('new'))
    expect(inserted.joints.map((j) => j.id)).toEqual(['new', '2r-j1', '2r-j2'])
  })

  it('appends after the last joint', () => {
    const base = createPreset('2R planar')
    const inserted = insertJoint(base, base.joints.length - 1, mk('new'))
    expect(inserted.joints.map((j) => j.id)).toEqual(['2r-j1', '2r-j2', 'new'])
  })

  it('inserts mid-chain and downstream joints move with the new joint', () => {
    const base = createPreset('2R planar')
    const inserted = insertJoint(base, 0, {
      id: 'mid',
      type: 'revolute',
      offset: [0, 0, 0.2],
      axis: [0, 0, 1],
    })
    expect(inserted.joints.map((j) => j.id)).toEqual(['2r-j1', 'mid', '2r-j2'])
    const fk = sketchFK(inserted)
    // J2 (now after "mid") is lifted by 0.2 along z with the new joint
    expect(approxEqualVec(fk.joints[2].origin, [0.6, 0, 0.2], 1e-12)).toBe(true)
    expect(approxEqualVec(fk.eeOrigin, [1.1, 0, 0.2], 1e-12)).toBe(true)
  })

  it('clamps out-of-range parent indices', () => {
    const base = createPreset('3R spatial')
    const hi = insertJoint(base, 99, mk('new'))
    expect(hi.joints[hi.joints.length - 1].id).toBe('new')
    const lo = insertJoint(base, -50, mk('new'))
    expect(lo.joints[0].id).toBe('new')
  })
})

describe('parseProject', () => {
  it('round-trips a preset', () => {
    for (const name of ['2R planar', '3R spatial', 'SCARA'] as const) {
      const p = createPreset(name)
      const parsed = parseProject(JSON.stringify(p))
      expect(parsed).toEqual(p)
    }
  })

  it('rejects malformed input', () => {
    expect(() => parseProject('not json')).toThrow()
    expect(() => parseProject('{}')).toThrow()
    expect(() =>
      parseProject(JSON.stringify({ schemaVersion: 1, convention: 'standard', joints: [], tool: {} })),
    ).toThrow()
  })
})
