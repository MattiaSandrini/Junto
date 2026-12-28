/** Fixed screen-space color key for the RGB axis convention (X red, Y green, Z blue). */
export function AxisLegend() {
  return (
    <div
      className="axis-legend"
      role="img"
      aria-label="Axis colors: X red, Y green, Z blue"
      title="Axis colors: X red, Y green, Z blue"
    >
      <svg width="86" height="52" viewBox="0 0 86 52" aria-hidden="true">
        <defs>
          <marker id="axis-arrow-x" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="5" markerHeight="5" orient="auto">
            <path d="M0,0 L8,4 L0,8 Z" fill="#B3261E" />
          </marker>
          <marker id="axis-arrow-y" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="5" markerHeight="5" orient="auto">
            <path d="M0,0 L8,4 L0,8 Z" fill="#17703F" />
          </marker>
          <marker id="axis-arrow-z" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="5" markerHeight="5" orient="auto">
            <path d="M0,0 L8,4 L0,8 Z" fill="#1D4ED8" />
          </marker>
        </defs>
        <circle cx="20" cy="37" r="2.2" fill="#5B655D" />
        <line x1="20" y1="37" x2="68" y2="32" stroke="#B3261E" strokeWidth="2.2" markerEnd="url(#axis-arrow-x)" />
        <line x1="20" y1="37" x2="52" y2="13" stroke="#17703F" strokeWidth="2.2" markerEnd="url(#axis-arrow-y)" />
        <line x1="20" y1="37" x2="20" y2="9" stroke="#1D4ED8" strokeWidth="2.2" markerEnd="url(#axis-arrow-z)" />
        <text x="71" y="38" fontSize="10" fontWeight="700" fill="#B3261E" fontFamily="DM Mono, monospace">X</text>
        <text x="56" y="12" fontSize="10" fontWeight="700" fill="#17703F" fontFamily="DM Mono, monospace">Y</text>
        <text x="14" y="8" fontSize="10" fontWeight="700" fill="#1D4ED8" fontFamily="DM Mono, monospace">Z</text>
      </svg>
    </div>
  )
}
