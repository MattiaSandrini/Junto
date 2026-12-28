import { Fragment } from 'react'
import { useAppStore } from '../store'
import { PRISMATIC_TRAVEL } from '../domain/attach'
import type { Joint, Link } from '../domain/sketch'
import { jointLabel, linkLabel, subscript } from '../domain/labels'
import { NumInput } from './NumInput'
import { fmt } from './format'

const DEG = 180 / Math.PI

function dialPoint(angleDeg: number, radius: number): [number, number] {
  const a = (angleDeg * Math.PI) / 180
  return [50 + Math.sin(a) * radius, 50 - Math.cos(a) * radius]
}

function JointDial({ joint, value, index }: { joint: Joint; value: number; index: number }) {
  const isRevolute = joint.type === 'revolute'
  if (isRevolute) {
    const deg = Math.max(-180, Math.min(180, value * DEG))
    const [ex, ey] = dialPoint(deg, 42)
    const arc =
      Math.abs(deg) > 0.5
        ? `M 50 8 A 42 42 0 0 ${deg >= 0 ? 1 : 0} ${ex.toFixed(2)} ${ey.toFixed(2)}`
        : ''
    return (
      <svg viewBox="0 0 100 100" className="dial-svg" aria-hidden="true">
        <circle cx="50" cy="50" r="47" className="dial-outer" />
        <circle cx="50" cy="50" r="42" className="dial-ticks" />
        <circle cx="50" cy="50" r="33" className="dial-inner" />
        {arc && <path d={arc} className="dial-arc" />}
        {Math.abs(deg) > 0.5 && (
          <circle cx={ex} cy={ey} r="4.2" className="dial-handle" />
        )}
        <line x1="50" y1="50" x2={ex} y2={ey} className="dial-pin" opacity={Math.abs(deg) > 0.5 ? 1 : 0} />
        <text x="50" y="55" textAnchor="middle" className="dial-label">
          {`θ${subscript(index)}`}
        </text>
      </svg>
    )
  }

  const fraction = Math.max(-1, Math.min(1, value / PRISMATIC_TRAVEL))
  const by = 50 - fraction * 23
  return (
    <svg viewBox="0 0 100 100" className="dial-svg" aria-hidden="true">
      <circle cx="50" cy="50" r="47" className="dial-outer" />
      <circle cx="50" cy="50" r="42" className="dial-ticks" />
      <circle cx="50" cy="50" r="33" className="dial-inner" />
      <line x1="36" y1="18" x2="36" y2="82" className="dial-rail" />
      <path d="M 31 24 L 36 16 L 41 24" className="dial-rail-head" />
      <path d="M 31 76 L 36 84 L 41 76" className="dial-rail-head" />
      <rect x="26" y={by - 9} width="20" height="18" rx="4" className="dial-block" />
      <text x="64" y="55" textAnchor="middle" className="dial-label">
        {`d${subscript(index)}`}
      </text>
    </svg>
  )
}

function LinkNode({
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
      className={`chain-link${selected ? ' selected' : ''}`}
      aria-pressed={selected}
      aria-label={`Select link ${linkLabel(index + 1)}`}
      onClick={onSelect}
    >
      <span className="lbar">
        <i />
        <b>{linkLabel(index + 1)}</b>
        <i />
      </span>
      <span className="lmeta">{fmt(link.length, 2)} m</span>
    </button>
  )
}

export function ChainDeck() {
  const project = useAppStore((s) => s.project)
  const q = useAppStore((s) => s.q)
  const selection = useAppStore((s) => s.selection)
  const setQ = useAppStore((s) => s.setQ)
  const resetQ = useAppStore((s) => s.resetQ)
  const selectJoint = useAppStore((s) => s.selectJoint)
  const selectLink = useAppStore((s) => s.selectLink)
  const selectEndEffector = useAppStore((s) => s.selectEndEffector)
  const appendJoint = useAppStore((s) => s.appendJoint)

  const jointIds = new Set(project.joints.map((j) => j.id))
  const baseLinks = project.links
    .map((link, index) => ({ link, index }))
    .filter(({ link }) => link.parentJointId === null)
  const linksAfter = (jointId: string) =>
    project.links
      .map((link, index) => ({ link, index }))
      .filter(({ link }) => link.parentJointId === jointId)
  const shownLinkIds = new Set([
    ...baseLinks.map(({ link }) => link.id),
    ...project.links.filter((l) => l.parentJointId && jointIds.has(l.parentJointId)).map((l) => l.id),
  ])
  const strayLinks = project.links
    .map((link, index) => ({ link, index }))
    .filter(({ link }) => !shownLinkIds.has(link.id))

  const selectedLinkId = selection?.kind === 'link' ? selection.id : null
  const selectedJointId = selection?.kind === 'joint' ? selection.id : null
  const selectedEe = selection?.kind === 'ee' && project.eePlaced
  const jointCount = project.joints.length
  const linkCount = project.links.length

  return (
    <section className="deck-main chain-deck" aria-label="Kinematic chain">
      <div className="deck-head">
        <div className="deck-heading">
          <h2 className="deck-title">Chain</h2>
          <span className="meta">
            {jointCount} {jointCount === 1 ? 'joint' : 'joints'}, {linkCount}{' '}
            {linkCount === 1 ? 'link' : 'links'}
          </span>
        </div>
        <button
          type="button"
          className="reset-btn"
          onClick={resetQ}
          title="Reset all joint values to zero"
        >
          Reset values
        </button>
      </div>

      <div className="chain-row">
        <div className="chain-track">
          {project.joints.length === 0 && (
            <div className="chain-empty">
              No joints yet. Add one here, or right-click a face to place a joint or link.
            </div>
          )}

          {baseLinks.map(({ link, index }) => (
            <LinkNode
              key={link.id}
              link={link}
              index={index}
              selected={selectedLinkId === link.id}
              onSelect={() => selectLink(link.id)}
            />
          ))}

          {project.joints.map((joint, index) => {
            const isRevolute = joint.type === 'revolute'
            const value = q[joint.id] ?? 0
            const selected = selectedJointId === joint.id
            return (
              <Fragment key={joint.id}>
                <div
                  className={`jnode${selected ? ' selected' : ''}`}
                  onClick={() => selectJoint(joint.id)}
                >
                  <button
                    type="button"
                    className="dial-btn"
                    aria-label={`Select joint ${jointLabel(index + 1)}`}
                    aria-pressed={selected}
                    onClick={() => selectJoint(joint.id)}
                  >
                    <JointDial joint={joint} value={value} index={index + 1} />
                  </button>
                  <div className="jname">
                    <b>{jointLabel(index + 1)}</b>
                    <span>{isRevolute ? 'revolute' : 'prismatic'}</span>
                  </div>
                  <div className="jvalue">
                    {isRevolute ? (
                      <>
                        <NumInput
                          ariaLabel={`Joint ${index + 1} angle`}
                          value={value * DEG}
                          step={1}
                          min={-180}
                          max={180}
                          onChange={(deg) => setQ(joint.id, (deg * Math.PI) / 180)}
                        />
                        <span>°</span>
                      </>
                    ) : (
                      <>
                        <NumInput
                          ariaLabel={`Joint ${index + 1} displacement`}
                          value={value}
                          step={0.01}
                          min={-PRISMATIC_TRAVEL}
                          max={PRISMATIC_TRAVEL}
                          onChange={(next) => setQ(joint.id, next)}
                        />
                        <span>m</span>
                      </>
                    )}
                  </div>
                  {isRevolute ? (
                    <input
                      className="chain-slider"
                      type="range"
                      aria-label={`Joint ${index + 1} angle slider`}
                      min={-180}
                      max={180}
                      step={1}
                      value={Math.max(-180, Math.min(180, value * DEG))}
                      onChange={(e) =>
                        setQ(joint.id, (Number(e.target.value) * Math.PI) / 180)
                      }
                    />
                  ) : (
                    <input
                      className="chain-slider"
                      type="range"
                      aria-label={`Joint ${index + 1} displacement slider`}
                      min={-PRISMATIC_TRAVEL}
                      max={PRISMATIC_TRAVEL}
                      step={0.01}
                      value={value}
                      onChange={(e) => setQ(joint.id, Number(e.target.value))}
                    />
                  )}
                </div>

                {linksAfter(joint.id).map(({ link, index: linkIndex }) => (
                  <LinkNode
                    key={link.id}
                    link={link}
                    index={linkIndex}
                    selected={selectedLinkId === link.id}
                    onSelect={() => selectLink(link.id)}
                  />
                ))}
              </Fragment>
            )
          })}

          {strayLinks.map(({ link, index }) => (
            <LinkNode
              key={link.id}
              link={link}
              index={index}
              selected={selectedLinkId === link.id}
              onSelect={() => selectLink(link.id)}
            />
          ))}

          {project.eePlaced && (
            <button
              type="button"
              className={`tnode${selectedEe ? ' selected' : ''}`}
              aria-pressed={Boolean(selectedEe)}
              aria-label="Select tool"
              onClick={selectEndEffector}
            >
              <span className="tool-icon">
                <svg viewBox="0 0 42 42" aria-hidden="true">
                  <g fill="currentColor">
                    <rect x="7" y="6" width="10" height="30" rx="3" />
                    <rect x="16" y="8" width="19" height="8" rx="3" />
                    <rect x="16" y="26" width="19" height="8" rx="3" />
                  </g>
                </svg>
              </span>
              <span className="tl">Tool</span>
              <span className="tsub">F_e</span>
            </button>
          )}

          <button
            type="button"
            className="add-node"
            onClick={() => appendJoint('revolute')}
            title="Append a revolute joint to the end of the chain"
          >
            <span className="add-btn">+</span>
            <span>Add joint</span>
          </button>
        </div>
      </div>
    </section>
  )
}
