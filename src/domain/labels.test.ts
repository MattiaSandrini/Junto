import { describe, expect, it } from 'vitest'
import { frameLabel, jointLabel, linkLabel, parseFrameLabel, subscript } from './labels'

describe('labels', () => {
  it('renders Unicode subscripts', () => {
    expect(subscript(1)).toBe('₁')
    expect(subscript(12)).toBe('₁₂')
    expect(jointLabel(3)).toBe('J₃')
    expect(linkLabel(4)).toBe('L₄')
  })

  it('renders frame labels and parses their subscript text', () => {
    expect(frameLabel(0)).toBe('F_b')
    expect(frameLabel(2)).toBe('F₂')
    expect(parseFrameLabel('F_b')).toBe('b')
    expect(parseFrameLabel('F_e')).toBe('e')
    expect(parseFrameLabel('F₀')).toBe('0')
    expect(parseFrameLabel('F₁₂')).toBe('12')
    expect(parseFrameLabel('J₁')).toBeNull()
  })
})
