import type { Project } from '../domain/sketch'

const SUBSCRIPTS = '₀₁₂₃₄₅₆₇₈₉'

/** Unicode subscript for non-negative integer labels (1 -> ₁). */
export function subNum(value: number): string {
  return String(value)
    .split('')
    .map((d) => SUBSCRIPTS[Number(d)] ?? d)
    .join('')
}

export function jointLabel(index1: number): string {
  return `J${subNum(index1)}`
}

export function linkLabel(index1: number): string {
  return `L${subNum(index1)}`
}

export function fmt(value: number, digits = 3): string {
  if (!Number.isFinite(value)) return '0'
  const r = Number(value.toFixed(digits))
  return String(r)
}

export function endpointLabel(project: Project, ref: string): string {
  if (ref === 'base') return 'Base'
  if (ref === 'ee') return 'EE'
  const idx = project.joints.findIndex((j) => j.id === ref)
  return idx >= 0 ? jointLabel(idx + 1) : '?'
}

export function linkEndpoints(
  project: Project,
  link: { parentJointId: string | null },
): { from: string; to: string } {
  const supportIndex = link.parentJointId
    ? project.joints.findIndex((j) => j.id === link.parentJointId)
    : -1
  const from = link.parentJointId
    ? supportIndex >= 0
      ? jointLabel(supportIndex + 1)
      : '?'
    : 'Base'
  const nextJoint = project.joints[supportIndex + 1]
  const to = nextJoint ? jointLabel(supportIndex + 2) : project.eePlaced ? 'EE' : '—'
  return { from, to }
}
