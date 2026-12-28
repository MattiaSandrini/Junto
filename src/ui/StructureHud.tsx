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

  return (
    <aside className="hud structure-hud">
      <section className="hud-group">
        <div className="panel-head">
          <h2>Joints</h2>
          <span className="muted">{project.joints.length} joints</span>
        </div>
        <ul className="chain-list">
          {project.joints.map((joint, index) => (
            <li key={joint.id}>
              <button
                type="button"
                className={`chain-row${
                  selection?.kind === 'joint' && selection.id === joint.id ? ' selected' : ''
                }`}
                onClick={() => selectJoint(joint.id)}
              >
                <span className={`badge ${joint.type}`}>
                  {joint.type === 'revolute' ? 'R' : 'P'}
                </span>
                <span className="chain-name">{jointLabel(index + 1)}</span>
                <span className="muted">{joint.type}</span>
                <span
                  role="button"
                  tabIndex={-1}
                  className="remove"
                  title="Remove joint"
                  onClick={(e) => {
                    e.stopPropagation()
                    removeJoint(joint.id)
                  }}
                >
                  ×
                </span>
              </button>
            </li>
          ))}
          {project.joints.length === 0 && (
            <li className="empty">Right-click the base plate to add a joint.</li>
          )}
        </ul>
      </section>

      <div className="hud-divider" />

      <section className="hud-group">
        <div className="panel-head">
          <h2>Links</h2>
          <span className="muted">{project.links.length} links</span>
        </div>
        <ul className="chain-list">
          {project.links.map((link, i) => {
            const { from, to } = linkEndpoints(project, link)
            return (
              <li key={link.id}>
                <button
                  type="button"
                  className={`chain-row${
                    selection?.kind === 'link' && selection.id === link.id
                      ? ' selected link-sel'
                      : ''
                  }`}
                  onClick={() => selectLink(link.id)}
                >
                  <span className="badge link">L</span>
                  <span className="chain-name">{linkLabel(i + 1)}</span>
                  <span className="muted link-detail">
                    <span>
                      from {from} to {to}
                    </span>
                  </span>
                  <span
                    role="button"
                    tabIndex={-1}
                    className="remove"
                    title="Remove link"
                    onClick={(e) => {
                      e.stopPropagation()
                      removeLink(link.id)
                    }}
                  >
                    ×
                  </span>
                </button>
              </li>
            )
          })}
          {project.links.length === 0 && (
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
                <button
                  type="button"
                  className={`chain-row${selection?.kind === 'ee' ? ' selected' : ''}`}
                  onClick={selectEndEffector}
                >
                  <span className="badge ee">E</span>
                  <span className="chain-name">EE</span>
                  <span className="muted">end effector</span>
                  <span
                    role="button"
                    tabIndex={-1}
                    className="remove"
                    title="Remove end effector"
                    onClick={(e) => {
                      e.stopPropagation()
                      removeEndEffector()
                    }}
                  >
                    ×
                  </span>
                </button>
              </li>
            </ul>
          </section>
        </>
      )}
    </aside>
  )
}
