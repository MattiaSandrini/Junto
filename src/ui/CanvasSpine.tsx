import { useAppStore } from '../store'
import { PRISMATIC_TRAVEL } from '../domain/attach'
import type { Joint, Link } from '../domain/sketch'
import { linkLabel } from '../domain/labels'
import { fmt } from './format'

const DEG = 180 / Math.PI

function dialPoint(angleDeg: number, radius: number): [number, number] {
  const a = (angleDeg * Math.PI) / 180
  return [50 + Math.sin(a) * radius, 50 - Math.cos(a) * radius]
}

function MiniDial({ joint, value, index }: { joint: Joint; value: number; index: number }) {
  const isRevolute = joint.type === 'revolute'
  const angle = isRevolute
    ? Math.max(-180, Math.min(180, value * DEG))
    : Math.max(-1, Math.min(1, value / PRISMATIC_TRAVEL)) * 120
  const [ex, ey] = dialPoint(angle, 42)
  const [nx, ny] = dialPoint(angle, 28.5)
  const showArc = Math.abs(angle) > 0.6
  const arc = showArc
    ? `M 50 8 A 42 42 0 0 ${angle >= 0 ? 1 : 0} ${ex.toFixed(2)} ${ey.toFixed(2)}`
    : ''

  return (
    <svg viewBox="0 0 100 100" className="mini-dial" aria-hidden="true">
      <circle cx="50" cy="50" r="47" fill="var(--surface)" stroke="var(--ink)" strokeWidth="2" />
      <circle
        cx="50"
        cy="50"
        r="42"
        fill="none"
        stroke="var(--ink)"
        strokeWidth="1.5"
        strokeDasharray="1.6 6"
        opacity=".35"
      />
      <circle
        cx="50"
        cy="50"
        r="34"
        fill="var(--surface)"
        stroke="var(--ink)"
        strokeWidth="1.5"
        opacity=".85"
      />
      {arc && (
        <path d={arc} fill="none" stroke="var(--joint)" strokeWidth="8" strokeLinecap="round" />
      )}
      {showArc && (
        <line
          x1="50"
          y1="50"
          x2={nx}
          y2={ny}
          stroke="var(--ink)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      )}
      <circle cx="50" cy="50" r="4" fill="var(--ink)" />
      <text
        x="50"
        y="44"
        textAnchor="middle"
        fontSize="17"
        fontWeight="800"
        fill="var(--ink)"
        style={{ fontFamily: 'var(--font-sans)' }}
      >
        {`J${index}`}
      </text>
      <text
        x="50"
        y="61"
        textAnchor="middle"
        fontSize="10"
        fontWeight="700"
        fill="var(--ink)"
        style={{ fontFamily: 'var(--font-sans)' }}
      >
        {isRevolute ? 'R' : 'P'}
      </text>
    </svg>
  )
}

function LinkConnector({
  link,
  index,
  selected,
  onSelect,
}: {
  link: Link
  index: number
  selected: boolean
  onSelect: () => void
}) {
  return (
    <button
      type="button"
      className={`splink${selected ? ' selected' : ''}`}
      aria-pressed={selected}
      aria-label={`Select link ${linkLabel(index + 1)}`}
      onClick={onSelect}
    >
      <span>
        {linkLabel(index + 1)} {fmt(link.length, 2)} m
      </span>
    </button>
  )
}

export function CanvasSpine() {
  const project = useAppStore((s) => s.project)
  const q = useAppStore((s) => s.q)
  const selection = useAppStore((s) => s.selection)
  const selectJoint = useAppStore((s) => s.selectJoint)
  const selectLink = useAppStore((s) => s.selectLink)
  const selectEndEffector = useAppStore((s) => s.selectEndEffector)

  const jointIndex = new Map(project.joints.map((j, i) => [j.id, i]))
  const baseLinks = project.links
    .map((link, index) => ({ link, index }))
    .filter(({ link }) => link.parentJointId === null)
  const linksAfter = (jointId: string) =>
    project.links
      .map((link, index) => ({ link, index }))
      .filter(({ link }) => link.parentJointId === jointId)
  const shownLinkIds = new Set([
    ...baseLinks.map(({ link }) => link.id),
    ...project.links
      .filter((l) => l.parentJointId && jointIndex.has(l.parentJointId))
      .map((l) => l.id),
  ])
  const strayLinks = project.links
    .map((link, index) => ({ link, index }))
    .filter(({ link }) => !shownLinkIds.has(link.id))

  const selectedJointId = selection?.kind === 'joint' ? selection.id : null
  const selectedLinkId = selection?.kind === 'link' ? selection.id : null
  const selectedEe = selection?.kind === 'ee' && project.eePlaced

  const linkNode = (link: Link, index: number) => (
    <LinkConnector
      key={link.id}
      link={link}
      index={index}
      selected={selectedLinkId === link.id}
      onSelect={() => selectLink(link.id)}
    />
  )

  return (
    <aside className="canvas-spine spine-builder" aria-label="Kinematic chain">
      {project.joints.length === 0 && (
        <div className="spine-empty">No joints yet. Right-click a face to place one.</div>
      )}

      {baseLinks.map(({ link, index }) => linkNode(link, index))}

      {project.joints.map((joint, i) => {
        const value = q[joint.id] ?? 0
        const selected = selectedJointId === joint.id
        const angle = joint.type === 'revolute' ? value * DEG : value
        return (
          <div key={joint.id} className="spine-item">
            <button
              type="button"
              className={`spj${selected ? ' selected' : ''}`}
              aria-pressed={selected}
              aria-label={`Select joint J${i + 1}`}
              onClick={() => selectJoint(joint.id)}
            >
              <MiniDial joint={joint} value={value} index={i + 1} />
              <span className="spmeta">
                <b>{`J${i + 1}`}</b>
                <em>
                  {joint.type === 'revolute'
                    ? `${fmt(angle, 0)}°`
                    : `${fmt(value, 2)} m`}
                </em>
              </span>
            </button>
            {linksAfter(joint.id).map(({ link, index }) => linkNode(link, index))}
          </div>
        )
      })}

      {strayLinks.map(({ link, index }) => linkNode(link, index))}

      {project.eePlaced && (
        <button
          type="button"
          className={`spj tool${selectedEe ? ' selected' : ''}`}
          aria-pressed={selectedEe}
          aria-label="Select tool"
          onClick={selectEndEffector}
        >
          <span className="mini-tool" aria-hidden="true">
            <svg viewBox="0 0 42 42">
              <g fill="currentColor">
                <rect x="7" y="6" width="10" height="30" rx="3" />
                <rect x="16" y="8" width="19" height="8" rx="3" />
                <rect x="16" y="26" width="19" height="8" rx="3" />
              </g>
            </svg>
          </span>
          <span className="spmeta">
            <b>Tool</b>
            <em>F_e</em>
          </span>
        </button>
      )}
    </aside>
  )
}
