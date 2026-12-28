import { useAppStore } from '../store'
import { linkEndpoints } from './format'
import { jointLabel, linkLabel } from '../domain/labels'

export function StructureHud() {
  const project = useAppStore((s) => s.project)
  const selection = useAppStore((s) => s.selection)
  const selectJoint = useAppStore((s) => s.selectJoint)
  const selectLink = useAppStore((s) => s.selectLink)
  const removeJoint = useAppStore((s) => s.removeJoint)
  const removeLink = useAppStore((s) => s.removeLink)
  const removeEndEffector = useAppStore((s) => s.removeEndEffector)
  const selectEndEffector = useAppStore((s) => s.selectEndEffector)

  const jointCount = project.joints.length
  const linkCount = project.links.length

  return (
    <section className="rail-section structure-hud">
      <div className="rail-title">
        <h2>Model</h2>
        <span className="rail-count">
          {jointCount} {jointCount === 1 ? 'joint' : 'joints'}, {linkCount}{' '}
          {linkCount === 1 ? 'link' : 'links'}
        </span>
      </div>
      <section className="hud-group">
        <div className="panel-head">
          <h2>Joints</h2>
          <span className="muted">
            {jointCount} {jointCount === 1 ? 'joint' : 'joints'}
          </span>
        </div>
        <ul className="chain-list">
          {project.joints.map((joint, index) => {
            const label = jointLabel(index + 1)
            const selected = selection?.kind === 'joint' && selection.id === joint.id
            return (
              <li key={joint.id}>
                <div className="chain-item">
                  <button
                    type="button"
                    className={`chain-row${selected ? ' selected' : ''}`}
                    aria-current={selected || undefined}
                    onClick={() => selectJoint(joint.id)}
                  >
                    <span className={`badge ${joint.type}`}>
                      {joint.type === 'revolute' ? 'R' : 'P'}
                    </span>
                    <span className="chain-name">{label}</span>
                    <span className="muted">{joint.type}</span>
                  </button>
                  <button
                    type="button"
                    className="remove"
                    title="Remove joint"
                    aria-label={`Remove joint ${label}`}
                    onClick={() => removeJoint(joint.id)}
                  >
                    ×
                  </button>
                </div>
              </li>
            )
          })}
          {jointCount === 0 && (
            <li className="empty">Right-click the base plate to add a joint.</li>
          )}
        </ul>
      </section>

      <div className="hud-divider" />

      <section className="hud-group">
        <div className="panel-head">
          <h2>Links</h2>
          <span className="muted">
            {linkCount} {linkCount === 1 ? 'link' : 'links'}
          </span>
        </div>
        <ul className="chain-list">
          {project.links.map((link, i) => {
            const { from, to } = linkEndpoints(project, link)
            const label = linkLabel(i + 1)
            const selected = selection?.kind === 'link' && selection.id === link.id
            return (
              <li key={link.id}>
                <div className="chain-item">
                  <button
                    type="button"
                    className={`chain-row${selected ? ' selected link-sel' : ''}`}
                    aria-current={selected || undefined}
                    onClick={() => selectLink(link.id)}
                  >
                    <span className="badge link">L</span>
                    <span className="chain-name">{label}</span>
                    <span className="muted link-detail">
                      <span>
                        from {from} to {to}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    className="remove"
                    title="Remove link"
                    aria-label={`Remove link ${label}`}
                    onClick={() => removeLink(link.id)}
                  >
                    ×
                  </button>
                </div>
              </li>
            )
          })}
          {linkCount === 0 && (
            <li className="empty">Right-click an object to add a link.</li>
          )}
        </ul>
      </section>

      {project.eePlaced && (
        <>
          <div className="hud-divider" />

          <section className="hud-group">
            <div className="panel-head">
              <h2>End effector</h2>
              <span className="muted">tool</span>
            </div>
            <ul className="chain-list">
              <li>
                <div className="chain-item">
                  <button
                    type="button"
                    className={`chain-row${selection?.kind === 'ee' ? ' selected' : ''}`}
                    aria-current={selection?.kind === 'ee' || undefined}
                    onClick={selectEndEffector}
                  >
                    <span className="badge ee">E</span>
                    <span className="chain-name">EE</span>
                    <span className="muted">end effector</span>
                  </button>
                  <button
                    type="button"
                    className="remove"
                    title="Remove end effector"
                    aria-label="Remove end effector"
                    onClick={removeEndEffector}
                  >
                    ×
                  </button>
                </div>
              </li>
            </ul>
          </section>
        </>
      )}
    </section>
  )
}
