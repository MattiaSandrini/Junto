import { useAppStore } from '../store'
import { jointLabel, linkLabel } from '../domain/labels'
import { fmt, linkEndpoints } from './format'

export function ChainBox() {
  const project = useAppStore((s) => s.project)
  const q = useAppStore((s) => s.q)
  const selection = useAppStore((s) => s.selection)
  const selectJoint = useAppStore((s) => s.selectJoint)
  const selectLink = useAppStore((s) => s.selectLink)
  const selectEndEffector = useAppStore((s) => s.selectEndEffector)
  const removeJoint = useAppStore((s) => s.removeJoint)
  const removeLink = useAppStore((s) => s.removeLink)
  const removeEndEffector = useAppStore((s) => s.removeEndEffector)

  const selectedJointId = selection?.kind === 'joint' ? selection.id : null
  const selectedLinkId = selection?.kind === 'link' ? selection.id : null
  const selectedEe = selection?.kind === 'ee' && project.eePlaced

  return (
    <aside className="canvas-spine chain-box" aria-label="Chain structure">
      <header className="chain-head">
        <h2>Chain</h2>
        <span className="chain-count">
          {project.joints.length} joints · {project.links.length} links
        </span>
      </header>

      <section className="chain-group">
        <div className="chain-group-head">
          <h3>Joints</h3>
          <span>{project.joints.length}</span>
        </div>
        <ul className="chain-list">
          {project.joints.map((joint, i) => {
            const selected = selectedJointId === joint.id
            const value = q[joint.id] ?? 0
            const isRev = joint.type === 'revolute'
            return (
              <li key={joint.id} className={`chain-row${selected ? ' selected' : ''}`}>
                <button
                  type="button"
                  className="chain-row-main"
                  aria-pressed={selected}
                  onClick={() => selectJoint(joint.id)}
                >
                  <span className={`chain-badge ${isRev ? 'joint' : 'prismatic'}`}>
                    {isRev ? 'R' : 'P'}
                  </span>
                  <span className="chain-row-copy">
                    <b>{jointLabel(i + 1)}</b>
                    <em>{`${isRev ? 'θ' : 'd'}${i + 1}`}</em>
                  </span>
                  <span className="chain-row-value">
                    {isRev ? `${fmt(value * (180 / Math.PI), 0)}°` : `${fmt(value, 2)} m`}
                  </span>
                </button>
                <button
                  type="button"
                  className="chain-x"
                  aria-label={`Remove joint ${jointLabel(i + 1)}`}
                  title="Remove joint"
                  onClick={() => removeJoint(joint.id)}
                >
                  ×
                </button>
              </li>
            )
          })}
          {project.joints.length === 0 && (
            <li className="chain-empty">Right-click a face to add a joint.</li>
          )}
        </ul>
      </section>

      <section className="chain-group">
        <div className="chain-group-head">
          <h3>Links</h3>
          <span>{project.links.length}</span>
        </div>
        <ul className="chain-list">
          {project.links.map((link, i) => {
            const selected = selectedLinkId === link.id
            const { from, to } = linkEndpoints(project, link)
            return (
              <li key={link.id} className={`chain-row${selected ? ' selected' : ''}`}>
                <button
                  type="button"
                  className="chain-row-main"
                  aria-pressed={selected}
                  onClick={() => selectLink(link.id)}
                >
                  <span className="chain-badge link">L</span>
                  <span className="chain-row-copy">
                    <b>{linkLabel(i + 1)}</b>
                    <em>{`${from} → ${to}`}</em>
                  </span>
                  <span className="chain-row-value">{fmt(link.length, 2)} m</span>
                </button>
                <button
                  type="button"
                  className="chain-x"
                  aria-label={`Remove link ${linkLabel(i + 1)}`}
                  title="Remove link"
                  onClick={() => removeLink(link.id)}
                >
                  ×
                </button>
              </li>
            )
          })}
          {project.links.length === 0 && (
            <li className="chain-empty">Right-click an object to add a link.</li>
          )}
        </ul>
      </section>

      <section className="chain-group">
        <div className="chain-group-head">
          <h3>EE</h3>
          <span>{project.eePlaced ? 1 : 0}</span>
        </div>
        <ul className="chain-list">
          {project.eePlaced ? (
            <li className={`chain-row${selectedEe ? ' selected' : ''}`}>
              <button
                type="button"
                className="chain-row-main"
                aria-pressed={selectedEe}
                onClick={selectEndEffector}
              >
                <span className="chain-badge ee">EE</span>
                <span className="chain-row-copy">
                  <b>Tool</b>
                  <em>F_e</em>
                </span>
              </button>
              <button
                type="button"
                className="chain-x"
                aria-label="Remove end effector"
                title="Remove end effector"
                onClick={removeEndEffector}
              >
                ×
              </button>
            </li>
          ) : (
            <li className="chain-empty">No end effector placed.</li>
          )}
        </ul>
      </section>
    </aside>
  )
}
