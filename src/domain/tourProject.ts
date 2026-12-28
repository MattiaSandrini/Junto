import { parseProject } from './projectParser'
import type { Project } from './sketch'

/**
 * Demo robot shown on first launch, under the onboarding tour: two revolute
 * joints and one prismatic joint, two links, tool placed and one DH frame per
 * joint already positioned, so the Frames tab has something to check.
 */
const TOUR_PROJECT_JSON = JSON.stringify({
  schemaVersion: 2,
  convention: 'standard',
  joints: [
    { id: '3r-j1', type: 'revolute', offset: [0, 0, 0.12], axis: [0, 0, 1] },
    { id: '3r-j2', type: 'revolute', offset: [0, 0, 0.45], axis: [0, 1, 0] },
    { id: 'j1', type: 'prismatic', offset: [0.4, 0, 0], axis: [0, -1, 0] },
  ],
  links: [
    {
      id: 'link-1',
      parentJointId: '3r-j1',
      offset: [0, 0, 0],
      axis: [0, 0, 1],
      length: 0.45,
    },
    {
      id: 'link-2',
      parentJointId: '3r-j2',
      offset: [0, 0, 0],
      axis: [1, 0, 0],
      length: 0.4,
    },
  ],
  tool: { offset: [0, 0, 0.35], rpy: [0, 0, 0] },
  eePlaced: true,
  frames: [
    { id: 'frame-base', jointId: null, position: [0, 0, 0], rpy: [0, 0, 0] },
    { id: 'frame-3r-j1', jointId: '3r-j1', position: [0, 0, 0], rpy: [0, 0, 0] },
    { id: 'frame-3r-j2', jointId: '3r-j2', position: [0, 0, 0], rpy: [0, 0, 0] },
    { id: 'frame-j1', jointId: 'j1', position: [0, 0, 0], rpy: [0, 0, 0] },
  ],
})

export function tourProject(): Project {
  return parseProject(TOUR_PROJECT_JSON)
}
