import { describe, expect, it } from 'vitest'
import { tourProject } from './tourProject'

describe('tourProject', () => {
  it('parses the demo robot shown under the tour', () => {
    const project = tourProject()
    expect(project.joints.map((j) => `${j.id}:${j.type}`)).toEqual([
      '3r-j1:revolute',
      '3r-j2:revolute',
      'j1:prismatic',
    ])
    expect(project.links).toHaveLength(2)
    expect(project.eePlaced).toBe(true)
    expect(project.frames.map((f) => f.jointId)).toEqual([
      null,
      '3r-j1',
      '3r-j2',
      'j1',
    ])
  })
})
