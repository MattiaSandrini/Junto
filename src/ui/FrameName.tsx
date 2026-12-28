const SUBSCRIPTS = '₀₁₂₃₄₅₆₇₈₉'

/**
 * Renders frame names with a real lowered subscript: F_b -> F<sub>b</sub>,
 * F_e -> F<sub>e</sub>, F₁ -> F<sub>1</sub>.
 */
export function FrameName({ label }: { label: string }) {
  const parts = /^F(?:_([A-Za-z]+)|([₀₁₂₃₄₅₆₇₈₉]+))$/.exec(label)
  if (!parts) return <>{label}</>
  const sub =
    parts[1] ??
    parts[2].replace(/[₀-₉]/g, (d) => String(SUBSCRIPTS.indexOf(d)))
  return (
    <span className="frame-name-text">
      F<sub>{sub}</sub>
    </span>
  )
}
