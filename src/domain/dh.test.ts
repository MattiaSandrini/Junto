import { describe, expect, it } from 'vitest'
import { decomposeDH, dhChain, dhTransform, wrapAngle, type DHParams } from './dh'
import {
  approxEqual,
  approxEqualMat,
  identity,
  mul,
  rotationX,
  rotationZ,
  transformPoint,
  translation,
} from './math'

function expectParamsClose(actual: DHParams, expected: DHParams, eps = 1e-9) {
  expect(wrapAngle(actual.theta - expected.theta)).toBeCloseTo(0, 9)
  expect(wrapAngle(actual.alpha - expected.alpha)).toBeCloseTo(0, 9)
  expect(actual.d).toBeCloseTo(expected.d, 9)
  expect(actual.a).toBeCloseTo(expected.a, 9)
  void eps
}

describe('dhTransform', () => {
  it('returns identity for all-zero parameters', () => {
    const T = dhTransform({ theta: 0, d: 0, a: 0, alpha: 0 })
    expect(approxEqualMat(T, identity())).toBe(true)
  })

  it('matches the textbook 4x4 matrix', () => {
    const theta = 0.3
    const d = 0.7
    const a = 1.2
    const alpha = -0.4
    const c = Math.cos
    const s = Math.sin
    const expected = [
      c(theta), -s(theta) * c(alpha), s(theta) * s(alpha), a * c(theta),
      s(theta), c(theta) * c(alpha), -c(theta) * s(alpha), a * s(theta),
      0, s(alpha), c(alpha), d,
      0, 0, 0, 1,
    ]
    const T = dhTransform({ theta, d, a, alpha })
    for (let i = 0; i < 16; i++) expect(T[i]).toBeCloseTo(expected[i], 12)
  })

  it('composes elementary transforms in the documented order', () => {
    const p: DHParams = { theta: 0.5, d: 0.2, a: 0.8, alpha: 1.1 }
    const manual = mul(
      mul(rotationZ(p.theta), translation(0, 0, p.d)),
      mul(translation(p.a, 0, 0), rotationX(p.alpha)),
    )
    expect(approxEqualMat(dhTransform(p), manual)).toBe(true)
  })
})

describe('decomposeDH', () => {
  it('round-trips random parameters', () => {
    let seed = 123456789
    const rand = () => {
      seed = (1664525 * seed + 1013904223) % 4294967296
      return seed / 4294967296
    }
    for (let i = 0; i < 200; i++) {
      const p: DHParams = {
        theta: (rand() * 2 - 1) * (Math.PI - 0.01),
        d: (rand() * 2 - 1) * 5,
        a: (rand() * 2 - 1) * 5,
        alpha: (rand() * 2 - 1) * (Math.PI - 0.01),
      }
      expectParamsClose(decomposeDH(dhTransform(p)), p)
    }
  })

  it('handles zero link length without losing theta', () => {
    const p: DHParams = { theta: 1.234, d: 0.5, a: 0, alpha: -0.6 }
    expectParamsClose(decomposeDH(dhTransform(p)), p)
  })
})

describe('dhChain', () => {
  it('equals the sequential product', () => {
    const table: DHParams[] = [
      { theta: 0.2, d: 0.1, a: 1.0, alpha: 0 },
      { theta: -0.5, d: 0, a: 0.8, alpha: 0 },
      { theta: 1.0, d: 0.3, a: 0.2, alpha: Math.PI / 2 },
    ]
    const chained = dhChain(table)
    const sequential = table.reduce((acc, p) => mul(acc, dhTransform(p)), identity())
    expect(approxEqualMat(chained, sequential)).toBe(true)
  })

  it('moves a known planar 2R point to the analytic position', () => {
    const l1 = 1
    const l2 = 0.5
    const q1 = 0.4
    const q2 = 0.7
    const table: DHParams[] = [
      { theta: q1, d: 0, a: l1, alpha: 0 },
      { theta: q2, d: 0, a: l2, alpha: 0 },
    ]
    const T = dhChain(table)
    const p = transformPoint(T, [0, 0, 0])
    expect(p[0]).toBeCloseTo(l1 * Math.cos(q1) + l2 * Math.cos(q1 + q2), 12)
    expect(p[1]).toBeCloseTo(l1 * Math.sin(q1) + l2 * Math.sin(q1 + q2), 12)
    expect(p[2]).toBeCloseTo(0, 12)
  })
})

describe('wrapAngle', () => {
  it('wraps into (-pi, pi]', () => {
    expect(approxEqual(wrapAngle(3 * Math.PI), Math.PI)).toBe(true)
    expect(wrapAngle(-Math.PI / 2)).toBeCloseTo(-Math.PI / 2)
    expect(wrapAngle(2 * Math.PI + 0.1)).toBeCloseTo(0.1)
    expect(wrapAngle(-2 * Math.PI - 0.1)).toBeCloseTo(-0.1)
  })
})
