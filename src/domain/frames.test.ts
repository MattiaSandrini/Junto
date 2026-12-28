import { describe, expect, it } from 'vitest'
import { createPreset, sketchFK, type Project, type PresetName } from './sketch'
import { originOf } from './math'
import {
  analyseFrames,
  canonicalFrameLocals,
  canonicalFrameWorldPoses,
  frameCandidates,
  frameWorldPoses,
  orderedFrames,
  rotationFromRpy,
  rpyFromRotation,
} from './frames'

function withFrames(project: Project, q: Record<string, number>): Project {
  const frames = orderedFrames(project)
  const locals = canonicalFrameLocals(project, q)
  const byId = new Map(frames.map((f) => [f.id, f]))
  return {
    ...project,
    frames: frames.map((f) => ({ ...byId.get(f.id)!, ...locals[frames.indexOf(f)] })),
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
    const fk = sketchFK(project, {})
    const poses = frameWorldPoses(project, fk)
    // z0 on joint1, z1 on joint2 (parallel offset 0.55), z2 on joint3 (offset 0.45)
    expect(originOf(poses[1].world)[0]).toBeCloseTo(0.55, 5)
    expect(originOf(poses[2].world)[0]).toBeCloseTo(1.0, 5)
    expect(poses[3].label).toBe('F₃')
  })

  it('offers canonical targets only when the frame differs from the solution', () => {
    const raw = createPreset('3R spatial')
    const candidates = frameCandidates(raw, {}, 1)
    expect(candidates.some((c) => c.id === 'canonical')).toBe(true)
    // Support target is hidden while the default frame already sits on it.
    expect(candidates.some((c) => c.id === 'support')).toBe(false)

    const solved = withFrames(raw, {})
    const solvedCandidates = frameCandidates(solved, {}, 1)
    expect(solvedCandidates.some((c) => c.id === 'canonical')).toBe(false)
    expect(solvedCandidates.some((c) => c.id === 'support')).toBe(true)
  })

  it('works for a single joint chain', () => {
    const p = createPreset('2R planar')
    const one: Project = { ...p, joints: p.joints.slice(0, 1), frames: p.frames.slice(0, 1) }
    const fixed = withFrames(one, {})
    const analysis = analyseFrames(fixed, {})
    expect(analysis.frames.every((f) => f.valid)).toBe(true)
    expect(canonicalFrameWorldPoses(fixed, {})).toHaveLength(2)
  })

  it('detects a frame that does not follow the rules', () => {
    const project = createPreset('2R planar')
    const analysis = analyseFrames(project, {})
    // Default identity frames attach F1 at joint 1, not on joint 2 axis.
    expect(analysis.frames[1].valid).toBe(false)
    expect(analysis.frames[1].rules.some((r) => !r.ok)).toBe(true)
  })
})
