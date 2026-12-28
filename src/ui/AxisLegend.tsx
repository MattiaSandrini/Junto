/**
 * Fixed screen-space color key for the RGB axis convention (X red, Y green,
 * Z blue). It replaces per-frame X/Y/Z letters in the 3D viewport.
 */
export function AxisLegend() {
  return (
    <div
      className="axis-legend"
      role="img"
      aria-label="Axis colors: X red, Y green, Z blue"
      title="Axis colors: X red · Y green · Z blue"
    >
      <svg width="86" height="52" viewBox="0 0 86 52" aria-hidden="true">
        <defs>
          <marker id="axis-arrow-x" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="5" markerHeight="5" orient="auto">
            <path d="M0,0 L8,4 L0,8 Z" fill="#ff7a7d" />
          </marker>
          <marker id="axis-arrow-y" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="5" markerHeight="5" orient="auto">
            <path d="M0,0 L8,4 L0,8 Z" fill="#5fd67a" />
          </marker>
          <marker id="axis-arrow-z" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="5" markerHeight="5" orient="auto">
            <path d="M0,0 L8,4 L0,8 Z" fill="#5fa0ff" />
          </marker>
        </defs>
        <circle cx="20" cy="37" r="2.2" fill="#cbd5e1" />
        <line x1="20" y1="37" x2="68" y2="32" stroke="#ff7a7d" strokeWidth="2.2" markerEnd="url(#axis-arrow-x)" />
        <line x1="20" y1="37" x2="52" y2="13" stroke="#5fd67a" strokeWidth="2.2" markerEnd="url(#axis-arrow-y)" />
        <line x1="20" y1="37" x2="20" y2="9" stroke="#5fa0ff" strokeWidth="2.2" markerEnd="url(#axis-arrow-z)" />
        <text x="71" y="38" fontSize="10" fontWeight="700" fill="#ff7a7d" fontFamily="ui-monospace, monospace">X</text>
        <text x="56" y="12" fontSize="10" fontWeight="700" fill="#5fd67a" fontFamily="ui-monospace, monospace">Y</text>
        <text x="14" y="8" fontSize="10" fontWeight="700" fill="#5fa0ff" fontFamily="ui-monospace, monospace">Z</text>
      </svg>
    </div>
  )
}
