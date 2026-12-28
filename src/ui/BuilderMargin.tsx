import { useAppStore } from '../store'
import { jointLabel, linkLabel } from '../domain/labels'

function ChainList() {
  const project = useAppStore((s) => s.project)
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
    <>
      <div className="fg-sec">
        <h3>Joints</h3>
        <span className="fg-count">{project.joints.length}</span>
      </div>
      <ul className="fg-chainlist">
        {project.joints.map((joint, index) => {
          const selected = selectedJointId === joint.id
          const isRev = joint.type === 'revolute'
          return (
            <li key={joint.id} className={`fg-crow${selected ? ' selected' : ''}`}>
              <button
                type="button"
                className="fg-row-main"
                aria-pressed={selected}
                onClick={() => selectJoint(joint.id)}
              >
                <span className={`fg-chip ${isRev ? 'r' : 'p'}`}>{isRev ? 'R' : 'P'}</span>
                <span className="fg-row-copy inline">
                  <b>{jointLabel(index + 1)}</b>
                  <em>{joint.type}</em>
                </span>
              </button>
              <button
                type="button"
                className="fg-row-x"
                aria-label={`Remove ${jointLabel(index + 1)}`}
                title="Remove joint"
                onClick={() => removeJoint(joint.id)}
              >
                ×
              </button>
            </li>
          )
        })}
      </ul>
      {project.joints.length === 0 && (
        <p className="fg-note">No joints yet. Right-click a face to attach one.</p>
      )}

      <div className="fg-sec spaced">
        <h3>Links</h3>
        <span className="fg-count">{project.links.length}</span>
      </div>
      <ul className="fg-chainlist">
        {project.links.map((link, index) => {
          const ownerJoint = link.parentJointId
            ? project.joints.find((j) => j.id === link.parentJointId)
            : null
          const ownerIndex = ownerJoint ? project.joints.indexOf(ownerJoint) : -1
          const owner = ownerIndex >= 0 ? jointLabel(ownerIndex + 1) : 'base'
          const selected = selectedLinkId === link.id
          return (
            <li key={link.id} className={`fg-crow${selected ? ' selected' : ''}`}>
              <button
                type="button"
                className="fg-row-main"
                aria-pressed={selected}
                onClick={() => selectLink(link.id)}
              >
                <span className="fg-chip link">L</span>
                <span className="fg-row-copy inline">
                  <b>{linkLabel(index + 1)}</b>
                  <em>on {owner}</em>
                </span>
              </button>
              <button
                type="button"
                className="fg-row-x"
                aria-label={`Remove ${linkLabel(index + 1)}`}
                title="Remove link"
                onClick={() => removeLink(link.id)}
              >
                ×
              </button>
            </li>
          )
        })}
      </ul>
      {project.links.length === 0 && (
        <p className="fg-note">No links yet. Right-click a face to add one.</p>
      )}

      <div className="fg-sec spaced">
        <h3>End effector</h3>
      </div>
      {project.eePlaced ? (
        <ul className="fg-chainlist">
          <li className={`fg-crow${selectedEe ? ' selected' : ''}`}>
            <button
              type="button"
              className="fg-row-main"
              aria-pressed={selectedEe}
              onClick={() => selectEndEffector()}
            >
              <span className="fg-chip ee">EE</span>
              <span className="fg-row-copy inline">
                <b>Tool</b>
                <em>Fₑ</em>
              </span>
            </button>
            <button
              type="button"
              className="fg-row-x"
              aria-label="Remove end effector"
              title="Remove end effector"
              onClick={removeEndEffector}
            >
              ×
            </button>
          </li>
        </ul>
      ) : (
        <p className="fg-note">Right-click a face to place the end effector.</p>
      )}
    </>
  )
}

export function BuilderMargin() {
  return (
    <aside className="fg-panel" aria-label="Robot">
      <ChainList />
      <p className="fg-note helper">
        Drag to orbit · Right-click to attach · Del removes the selection
      </p>
    </aside>
  )
}
