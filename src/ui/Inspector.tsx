import { useAppStore } from '../store'
import { JointAngles } from './JointAngles'
import { NumInput } from './NumInput'
import { endpointLabel } from './format'
import { jointLabel, linkLabel } from '../domain/labels'

export function Inspector() {
  const project = useAppStore((s) => s.project)
  const selection = useAppStore((s) => s.selection)
  const updateJoint = useAppStore((s) => s.updateJoint)
  const updateLink = useAppStore((s) => s.updateLink)
  const removeLink = useAppStore((s) => s.removeLink)
  const removeJoint = useAppStore((s) => s.removeJoint)
  const removeEndEffector = useAppStore((s) => s.removeEndEffector)
  const updateToolRpy = useAppStore((s) => s.updateToolRpy)
  const numericLengths = useAppStore((s) => s.numericLengths)
  const setNumericLengths = useAppStore((s) => s.setNumericLengths)

  if (selection?.kind === 'ee') {
    if (!project.eePlaced) return null
    const rpy = project.tool.rpy ?? [0, 0, 0]
    const setRpy = (index: 0 | 1 | 2, deg: number) => {
      const next: [number, number, number] = [rpy[0], rpy[1], rpy[2]]
      next[index] = (deg * Math.PI) / 180
      updateToolRpy(next)
    }
    return (
      <div className="selection-hud">
        <div className="selection-id">
          <span className="badge ee">E</span>
          <strong>End effector</strong>
          <span className="muted">tool</span>
        </div>
        <div className="selection-divider" />
        <div className="selection-angles">
          <span className="selection-label">Orientation RPY°</span>
          <div className="vec3">
            {(['RX', 'RY', 'RZ'] as const).map((label, i) => (
              <label key={label} className="field">
                <span className={`axis-tag axis-${['x', 'y', 'z'][i]}`}>{label}°</span>
                <NumInput
                  value={(rpy[i] * 180) / Math.PI}
                  step={5}
                  onChange={(n) => setRpy(i as 0 | 1 | 2, n)}
                />
              </label>
            ))}
          </div>
        </div>
        <button
          className="btn small danger"
          type="button"
          onClick={removeEndEffector}
        >
          Remove
        </button>
      </div>
    )
  }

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
          <strong>Link {linkLabel(linkIndex + 1)}</strong>
          <span className="muted">on {support}</span>
        </div>
        <div className="selection-divider" />
        <div className="selection-angles">
          <div className="length-head">
            <span className="selection-label">Length</span>
            <label className="force-toggle length-toggle" title="Show numeric link lengths">
              <input
                type="checkbox"
                checked={numericLengths}
                onChange={(e) => setNumericLengths(e.target.checked)}
              />
              Numeric
            </label>
          </div>
          <div className="selection-field">
            {numericLengths ? (
              <NumInput
                value={link.length}
                step={0.05}
                min={0.05}
                onChange={(length) => updateLink(link.id, { length })}
              />
            ) : (
              <span className="symbolic-length">{linkLabel(linkIndex + 1)}</span>
            )}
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
        <strong>Joint {jointLabel(index + 1)}</strong>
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
