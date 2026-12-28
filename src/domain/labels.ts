const SUBSCRIPTS = '₀₁₂₃₄₅₆₇₈₉'

/** Unicode subscript for a non-negative integer label (1 -> ₁). */
export function subscript(n: number): string {
  return String(n)
    .split('')
    .map((c) => SUBSCRIPTS[Number(c)] ?? c)
    .join('')
}

export function jointLabel(index1: number): string {
  return `J${subscript(index1)}`
}

export function linkLabel(index1: number): string {
  return `L${subscript(index1)}`
}

/** Frame display name: base is F_b, joints use F with a subscript number (F₁, Fₙ). */
export function frameLabel(index: number): string {
  if (index === 0) return 'F_b'
  return `F${subscript(index)}`
}

/**
 * Parse a frame label into its rendered subscript text.
 * F_b -> b, F_e -> e, F₁ -> 1. Returns null for non-frame labels.
 */
export function parseFrameLabel(label: string): string | null {
  const parts = /^F(?:_([A-Za-z]+)|([₀₁₂₃₄₅₆₇₈₉]+))$/.exec(label)
  if (!parts) return null
  return (
    parts[1] ??
    parts[2].replace(/[₀-₉]/g, (d) => String(SUBSCRIPTS.indexOf(d)))
  )
}
