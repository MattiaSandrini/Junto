import { useAppStore } from '../store'
import { PRISMATIC_TRAVEL } from '../domain/attach'
import type { Joint, Link } from '../domain/sketch'
import { jointLabel, linkLabel, subscript } from '../domain/labels'
import { fmt } from './format'

const DEG = 180 / Math.PI

function dialPoint(angleDeg: number, radius: number): [number, number] {
  const a = (angleDeg * Math.PI) / 180
  return [24 + Math.sin(a) * radius, 24 - Math.cos(a) * radius]
}

function MiniDial({ joint, value, index }: { joint: Joint; value: number; index: number }) {
  if (joint.type === 'revolute') {
    const deg = Math.max(-180, Math.min(180, value * DEG))
    const [hx, hy] = dialPoint(deg, 13)
    return (
      <svg viewBox="0 0 48 48" className="mini-dial" aria-hidden="true">
        <circle cx="24" cy="24" r="21" />
        <circle cx="24" cy="24" r="15.5" className="mini-inner" />
        <line x1="24" y1="24" x2={hx} y2={hy} className="mini-hand" />
        <circle cx={hx} cy={hy} r="2.8" className="mini-handle" />
        <text x="24" y="27" textAnchor="middle" className="mini-label">
          {`J${subscript(index)}`}
        </text>
      </svg>
    )
  }

  const fraction = Math.max(-1, Math.min(1, value / PRISMATIC_TRAVEL))
  const by = 24 - fraction * 10
  return (
    <svg viewBox="0 0 48 48" className="mini-dial" aria-hidden="true">
      <circle cx="24" cy="24" r="21" />
      <circle cx="24" cy="24" r="15.5" className="mini-inner" />
      <line x1="17" y1="10" x2="17" y2="38" className="mini-rail" />
      <rect x="13.5" y={by - 4} width="7" height="8" rx="2" className="mini-handle" />
      <text x="27" y="27" textAnchor="middle" className="mini-label">
        {`J${subscript(index)}`}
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
  const appendJoint = useAppStore((s) => s.appendJoint)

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
              aria-label={`Select joint ${jointLabel(i + 1)}`}
              onClick={() => selectJoint(joint.id)}
            >
              <MiniDial joint={joint} value={value} index={i + 1} />
              <span className="spmeta">
                <b>{jointLabel(i + 1)}</b>
                <em>
                  {joint.type === 'revolute'
                    ? `${fmt(angle, 0)}°`
                    : `${fmt(value, 2)} m`}
                </em>
                <small>{joint.type === 'revolute' ? 'revolute' : 'prismatic'}</small>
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
            <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 5v8l4 3h6l4-3V5" />
              <path d="M16 16v11" />
              <path d="M11 27h10" />
            </svg>
          </span>
          <span className="spmeta">
            <b>Tool</b>
            <em>F_e</em>
            <small>end effector</small>
          </span>
        </button>
      )}

      <button
        type="button"
        className="spadd"
        onClick={() => appendJoint('revolute')}
        title="Append a revolute joint at the end of the chain"
      >
        + Add joint
      </button>
    </aside>
  )
}
