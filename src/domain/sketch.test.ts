import { describe, expect, it } from 'vitest'
import {
  canAttachJoint,
  canAttachLink,
  canPlaceEndEffector,
  createPreset,
  defaultFramesFor,
  insertJoint,
  removeJoint,
  sketchFK,
  type Project,
} from './sketch'
import { parseProject } from './projectParser'
import { jointMountLift } from './attach'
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
      schemaVersion: 2,
      convention: 'standard',
      joints: [],
      links: [],
      tool: { offset: [0.1, 0.2, 0.3] },
      eePlaced: true,
      frames: defaultFramesFor([]),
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
    // The first joint is mounted on the plate: its origin is lifted by the
    // mount height, which shifts the whole arm up by the same amount.
    const mount = jointMountLift('revolute')
    const expected: Vec3 = [
      l1 * Math.cos(q1) + l2 * Math.cos(q1 + q2),
      l1 * Math.sin(q1) + l2 * Math.sin(q1 + q2),
      mount,
    ]
    expect(approxEqualVec(fk.eeOrigin, expected, 1e-12)).toBe(true)
    expect(fk.joints[1].origin[0]).toBeCloseTo(l1 * Math.cos(q1), 12)
    expect(fk.joints[1].origin[1]).toBeCloseTo(l1 * Math.sin(q1), 12)
  })

  it('slides a prismatic joint along its (tilted) axis', () => {
    const p: Project = {
      schemaVersion: 2,
      convention: 'standard',
      joints: [
        {
          id: 'p1',
          type: 'prismatic',
          offset: [0, 0, 0],
          axis: [1, 1, 0],
        },
      ],
      links: [],
      tool: { offset: [0, 0, 0] },
      eePlaced: false,
      frames: defaultFramesFor([
        {
          id: 'p1',
          type: 'prismatic',
          offset: [0, 0, 0],
          axis: [1, 1, 0],
        },
      ]),
    }
    const fk = sketchFK(p, { p1: 2 })
    const s = Math.SQRT2
    expect(approxEqualVec(fk.eeOrigin, [s, s, 0], 1e-12)).toBe(true)
  })

  it('keeps the tool rigid with the last joint', () => {
    const p = createPreset('SCARA')
    const fk0 = sketchFK(p)
    // SCARA J3 is prismatic pointing down (axis [0, 0, -1]): positive d moves
    // the rail, and the tool mounted on its end, downward.
    const fkQ = sketchFK(p, { 'scara-j3': 0.4 })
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
    const z = jointMountLift('revolute') + 0.45
    expect(approxEqualVec(fk.joints[1].origin, [0, 0, z], 1e-12)).toBe(true)
    expect(approxEqualVec(fk.joints[2].origin, [0.5, 0, z], 1e-12)).toBe(true)
    expect(approxEqualVec(fk.eeOrigin, [0.95, 0, z], 1e-12)).toBe(true)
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
    // J2 (now after "mid") is lifted by 0.2 along z with the new joint, on
    // top of the base mount height of J1.
    const z = jointMountLift('revolute') + 0.2
    expect(approxEqualVec(fk.joints[2].origin, [0.6, 0, z], 1e-12)).toBe(true)
    expect(approxEqualVec(fk.eeOrigin, [1.1, 0, z], 1e-12)).toBe(true)
  })

  it('clamps out-of-range parent indices', () => {
    const base = createPreset('3R spatial')
    const hi = insertJoint(base, 99, mk('new'))
    expect(hi.joints[hi.joints.length - 1].id).toBe('new')
    const lo = insertJoint(base, -50, mk('new'))
    expect(lo.joints[0].id).toBe('new')
  })
})

describe('links', () => {
  const mk = (id: string) => ({
    id,
    type: 'revolute' as const,
    offset: [0, 0, 0] as Vec3,
    axis: [0, 0, 1] as Vec3,
  })

  it('creates placed chain links for presets', () => {
    const p = createPreset('2R planar')
    expect(p.links.map((l) => [l.parentJointId, l.length])).toEqual([
      ['2r-j1', 0.6],
      ['2r-j2', 0.5],
    ])
    expect(approxEqualVec(p.links[0].offset, [0, 0, 0], 1e-12)).toBe(true)
    expect(approxEqualVec(p.links[0].axis, [1, 0, 0], 1e-12)).toBe(true)
  })

  it('keeps links attached to their support on joint insert', () => {
    const base = createPreset('2R planar')
    const mid = insertJoint(base, 0, mk('new'))
    expect(mid.links).toEqual(base.links)
  })

  it('removes links mounted on a removed joint', () => {
    const base = createPreset('3R spatial')
    const removed = removeJoint(base, '3r-j2')
    expect(removed.joints.map((j) => j.id)).toEqual(['3r-j1', '3r-j3'])
    expect(removed.links.some((l) => l.parentJointId === '3r-j2')).toBe(false)
  })

  it('migrates legacy endpoint links into placed beams', () => {
    const p = createPreset('2R planar')
    const raw = JSON.parse(JSON.stringify(p))
    raw.links = [
      { id: 'l-base', from: 'base', to: '2r-j1' },
      { id: 'l-12', from: '2r-j1', to: '2r-j2' },
      { id: 'l-ee', from: '2r-j2', to: 'ee' },
    ]
    const parsed = parseProject(JSON.stringify(raw))
    expect(parsed.links.map((l) => l.parentJointId)).toEqual(['2r-j1', '2r-j2'])
    // Lengths come from subtracting endpoint positions: compare within FP tolerance.
    expect(parsed.links[0].length).toBeCloseTo(0.6, 12)
    expect(parsed.links[1].length).toBeCloseTo(0.5, 12)
  })

  it('rejects links mounted on unknown joints', () => {
    const p = createPreset('2R planar')
    const raw = JSON.parse(JSON.stringify(p))
    raw.links[0].parentJointId = 'ghost'
    expect(() => parseProject(JSON.stringify(raw))).toThrow(/unknown joint/i)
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

  it('migrates a v1 project to v2 with default frames', () => {
    const p = createPreset('SCARA')
    const legacy = JSON.parse(JSON.stringify(p))
    legacy.schemaVersion = 1
    delete legacy.frames
    const parsed = parseProject(JSON.stringify(legacy))
    expect(parsed.schemaVersion).toBe(2)
    expect(parsed.frames).toHaveLength(parsed.joints.length + 1)
    expect(parsed.frames[0].jointId).toBeNull()
    expect(parsed.frames.map((f) => f.jointId)).toEqual([null, ...parsed.joints.map((j) => j.id)])
  })

  it('rejects broken v2 frame sets', () => {
    const p = createPreset('2R planar')
    const missing = JSON.parse(JSON.stringify(p))
    missing.frames = missing.frames.filter((f: { jointId: string | null }) => f.jointId !== '2r-j2')
    expect(() => parseProject(JSON.stringify(missing))).toThrow(/no frame/i)

    const duplicateBase = JSON.parse(JSON.stringify(p))
    duplicateBase.frames.push({ ...duplicateBase.frames[0], id: 'another-base' })
    expect(() => parseProject(JSON.stringify(duplicateBase))).toThrow(/base frame/i)
  })
})

describe('attachment rules', () => {
  const mk = (id: string, type: 'revolute' | 'prismatic' = 'revolute') => ({
    id,
    type,
    offset: [0, 0, 0] as Vec3,
    axis: [0, 0, 1] as Vec3,
  })

  it('allows a single child on the empty base only', () => {
    const empty = createPreset('2R planar')
    empty.joints = []
    empty.links = []
    const base = { kind: 'base' as const, sourceId: 'base', parentIndex: -1 }
    expect(canAttachJoint(empty, base)).toBe(true)
    expect(canAttachLink(empty, base)).toBe(true)

    const full = createPreset('2R planar')
    expect(canAttachJoint(full, base)).toBe(false)
    expect(canAttachLink(full, base)).toBe(false)
  })

  it('respects joint and link occupancy in the serial chain', () => {
    const p = createPreset('2R planar')
    // link-2 is the terminal link: its end is free for the next joint.
    expect(canAttachJoint(p, { kind: 'link', sourceId: 'link-1', parentIndex: 0, surface: 'end' })).toBe(false)
    expect(canAttachJoint(p, { kind: 'link', sourceId: 'link-2', parentIndex: 1, surface: 'end' })).toBe(true)
    expect(canPlaceEndEffector(p, { kind: 'link', sourceId: 'link-2', parentIndex: 1, surface: 'end' })).toBe(true)
    expect(canPlaceEndEffector(p, { kind: 'link', sourceId: 'link-2', parentIndex: 1, surface: 'side' })).toBe(false)
    // J2 already has its outgoing link.
    expect(canAttachLink(p, { kind: 'joint', sourceId: '2r-j2', parentIndex: 1 })).toBe(false)
    expect(canAttachLink(p, { kind: 'joint', sourceId: '2r-j1', parentIndex: 0 })).toBe(false)
  })

  it('blocks the rail end once a child joint is mounted on it', () => {
    const p = createPreset('SCARA')
    const rail = { kind: 'rail' as const, sourceId: 'scara-j3', parentIndex: 2, surface: 'rail +Z' }
    expect(canAttachJoint(p, rail)).toBe(true)
    expect(canPlaceEndEffector(p, rail)).toBe(true)
    const withChild = insertJoint(p, 2, mk('extra'))
    expect(canAttachJoint(withChild, rail)).toBe(false)
    expect(canPlaceEndEffector(withChild, { ...rail, parentIndex: 3 })).toBe(false)
  })
})

describe('custom F0 lifetime', () => {
  const frame0 = { position: [0, 0, 0.2] as Vec3, rpy: [0, 0, 0] as Vec3 }

  it('clears F0 when the first joint is removed or inserted in front', () => {
    const p = { ...createPreset('2R planar'), frame0 }
    expect(removeJoint(p, '2r-j1').frame0).toBeUndefined()
    expect(removeJoint(p, '2r-j2').frame0).toEqual(frame0)
    const extra = { id: 'extra', type: 'revolute' as const, offset: [0, 0, 0] as Vec3, axis: [0, 0, 1] as Vec3 }
    expect(insertJoint(p, -1, extra).frame0).toBeUndefined()
    expect(insertJoint(p, 0, extra).frame0).toEqual(frame0)
  })
})
