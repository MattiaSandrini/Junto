import { useAppStore } from '../store'
import { JointAngles } from './JointAngles'
import { NumInput } from './NumInput'
import { endpointLabel } from './format'

export function Inspector() {
  const project = useAppStore((s) => s.project)
  const selection = useAppStore((s) => s.selection)
  const updateJoint = useAppStore((s) => s.updateJoint)
  const updateLink = useAppStore((s) => s.updateLink)
  const removeLink = useAppStore((s) => s.removeLink)
  const removeJoint = useAppStore((s) => s.removeJoint)

  if (selection?.kind === 'link') {
    const linkIndex = project.links.findIndex((l) => l.id === selection.id)
    const link = linkIndex >= 0 ? project.links[linkIndex] : null
    if (!link) return null
    const support = link.parentJointId
      ? endpointLabel(project, link.parentJointId)
      : 'Base'
    return (
      <div className="selection-hud">
        <div className="selection-id">
          <span className="badge link">L</span>
          <strong>Link L{linkIndex + 1}</strong>
          <span className="muted">on {support}</span>
        </div>
        <div className="selection-divider" />
        <div className="selection-angles">
          <span className="selection-label">Length</span>
          <div className="selection-field">
            <NumInput
              value={link.length}
              step={0.05}
              min={0.05}
              onChange={(length) => updateLink(link.id, { length })}
            />
          </div>
        </div>
        <div className="selection-divider" />
        <div className="selection-angles">
          <span className="selection-label">Axis rotation</span>
          <JointAngles
            key={link.id}
            axis={link.axis}
            onChange={(axis) => updateLink(link.id, { axis })}
          />
        </div>
        <button
          className="btn small danger"
          type="button"
          onClick={() => removeLink(link.id)}
        >
          Remove
        </button>
      </div>
    )
  }

  const index =
    selection?.kind === 'joint'
      ? project.joints.findIndex((j) => j.id === selection.id)
      : -1
  const joint = index >= 0 ? project.joints[index] : null
  if (!joint) return null

  return (
    <div className="selection-hud">
      <div className="selection-id">
        <span className={`badge ${joint.type}`}>{joint.type === 'revolute' ? 'R' : 'P'}</span>
        <strong>Joint J{index + 1}</strong>
        <span className="muted">{joint.type}</span>
      </div>
      <div className="selection-divider" />
      <div className="selection-angles">
        <span className="selection-label">Axis rotation</span>
        <JointAngles
          key={joint.id}
          axis={joint.axis}
          onChange={(axis) => updateJoint(joint.id, { axis })}
        />
      </div>
      <button
        className="btn small danger"
        type="button"
        onClick={() => removeJoint(joint.id)}
      >
        Remove
      </button>
    </div>
  )
}
