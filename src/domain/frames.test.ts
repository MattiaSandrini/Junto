import { describe, expect, it } from 'vitest'
import { createPreset, type Project, type PresetName } from './sketch'
import { originOf, rotationFromRpy, rpyFromRotation } from './math'
import { analyseFrames, canonicalFrameLocals, orderedFrames } from './frames'

function withFrames(project: Project, q: Record<string, number>): Project {
  const frames = orderedFrames(project)
  const locals = canonicalFrameLocals(project, q)
  return {
    ...project,
    frames: frames.map((f, index) => (index === 0 ? f : { ...f, ...locals[index] })),
  }
}

describe('frames rotation helpers', () => {
  it('round-trips arbitrary RPY triples', () => {
    const samples: [number, number, number][] = [
      [0, 0, 0],
      [0.3, -0.4, 1.2],
      [-1.1, 0.7, -2.4],
      [2.5, 0.2, 0.9],
    ]
    for (const rpy of samples) {
      const m = rotationFromRpy(rpy)
      const back = rpyFromRotation(m)
      const again = rotationFromRpy(back)
      for (let i = 0; i < 12; i++) {
        if (i === 3 || i === 7 || i === 11) continue
        expect(again[i]).toBeCloseTo(m[i], 8)
      }
    }
  })
})

describe('canonical DH frames', () => {
  const presets: PresetName[] = ['2R planar', '3R spatial', 'SCARA']

  for (const preset of presets) {
    it(`is valid and residual-free for ${preset}`, () => {
      const base = createPreset(preset)
      // Test at zero and at a non-trivial configuration.
      for (const q of [{}, { ...Object.fromEntries(base.joints.map((j, i) => [j.id, 0.4 + i * 0.2])) }]) {
        const project = withFrames(base, q)
        const analysis = analyseFrames(project, q)
        const bad = analysis.frames.filter((f) => !f.valid)
        expect(bad, JSON.stringify(bad.map((b) => ({ label: b.label, rules: b.rules })))).toHaveLength(0)
        expect(analysis.cumulativeResidualNorm).toBeLessThan(1e-6)
        expect(analysis.cumulativeResidualAngle).toBeLessThan(1e-6)
        for (const row of analysis.table) {
          expect(row.residualNorm).toBeLessThan(1e-6)
          expect(row.residualAngle).toBeLessThan(1e-6)
        }
      }
    })
  }

  it('keeps a solved frame set valid when the joints move', () => {
    for (const preset of ['2R planar', '3R spatial', 'SCARA'] as const) {
      const base = createPreset(preset)
      const solved = withFrames(base, {})
      const q = Object.fromEntries(base.joints.map((j, i) => [j.id, -0.5 + i * 0.35]))
      const analysis = analyseFrames(solved, q)
      expect(analysis.invalidCount, preset).toBe(0)
      expect(analysis.cumulativeResidualNorm).toBeLessThan(1e-6)
      expect(analysis.cumulativeResidualAngle).toBeLessThan(1e-6)
    }
  })

  it('places the SCARA standard frames on the joint axes', () => {
    const project = withFrames({ ...createPreset('SCARA') }, {})
    const poses = analyseFrames(project, {}).frames
    // z0 on joint1, z1 on joint2 (parallel offset 0.55), z2 on joint3 (offset 0.45)
    expect(originOf(poses[1].world)[0]).toBeCloseTo(0.55, 5)
    expect(originOf(poses[2].world)[0]).toBeCloseTo(1.0, 5)
    expect(poses[3].label).toBe('F₃')
  })

  it('keeps F_b anchored at the world origin', () => {
    const p = createPreset('2R planar')
    const qs: Record<string, number>[] = [{}, { '2r-j1': 0.7, '2r-j2': -0.4 }]
    for (const q of qs) {
      const analysis = analyseFrames(p, q)
      expect(analysis.frames[0].frame.jointId).toBeNull()
      expect(originOf(analysis.frames[0].world)).toEqual([0, 0, 0])
    }
  })

  it('works for a single joint chain', () => {
    const p = createPreset('2R planar')
    const one: Project = { ...p, joints: p.joints.slice(0, 1), frames: p.frames.slice(0, 1) }
    const fixed = withFrames(one, {})
    const analysis = analyseFrames(fixed, {})
    expect(analysis.frames.every((f) => f.valid)).toBe(true)
    expect(canonicalFrameLocals(fixed, {})).toHaveLength(2)
  })

  it('detects a frame that does not follow the rules', () => {
    const project = createPreset('2R planar')
    const analysis = analyseFrames(project, {})
    // Default identity frames attach F1 at joint 1, not on joint 2 axis.
    expect(analysis.frames[1].valid).toBe(false)
    expect(analysis.frames[1].rules.some((r) => !r.ok)).toBe(true)
  })
})

describe('canonical helpers', () => {
  it('returns F0 local to joint 1 and memoises analysis', () => {
    const p = createPreset('3R spatial')
    const q = { '3r-j1': 0.3 }
    const locals = canonicalFrameLocals(p, q)
    const analysis = analyseFrames(p, q)
    expect(locals).toHaveLength(p.joints.length + 1)
    expect(locals[0].position[0]).toBeCloseTo(analysis.frame0.frame.position[0], 8)
    expect(locals[0].rpy[0]).toBeCloseTo(analysis.frame0.frame.rpy[0], 8)
    expect(analyseFrames(p, q)).toBe(analysis)
  })
})
