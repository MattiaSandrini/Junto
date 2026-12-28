import { parseFrameLabel } from '../domain/labels'

/**
 * Renders frame names with a real lowered subscript: F_b -> F<sub>b</sub>,
 * F_e -> F<sub>e</sub>, F₁ -> F<sub>1</sub>.
 */
export function FrameName({ label }: { label: string }) {
  const sub = parseFrameLabel(label)
  if (sub === null) return <>{label}</>
  return (
    <span className="frame-name-text">
      F<sub>{sub}</sub>
    </span>
  )
}
