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

  let content = (
    <p className="rail-empty">Select a joint, a link or the end effector to edit it.</p>
  )

  if (selection?.kind === 'ee' && project.eePlaced) {
    const rpy = project.tool.rpy ?? [0, 0, 0]
    const setRpy = (index: 0 | 1 | 2, deg: number) => {
      const next: [number, number, number] = [rpy[0], rpy[1], rpy[2]]
      next[index] = (deg * Math.PI) / 180
      updateToolRpy(next)
    }
    content = (
      <>
        <div className="inspector-title">
          <span className="badge ee">E</span>
          <div>
            <strong>End effector</strong>
            <span className="inspector-sub">Orientation in the tool frame</span>
          </div>
          <button
            className="btn small danger inspector-remove"
            type="button"
            onClick={removeEndEffector}
          >
            Remove
          </button>
        </div>
        <div className="rail-divider" />
        <div className="inspector-fields">
          <div className="inspector-field-head">
            <span className="selection-label">Orientation</span>
            <span className="inspector-hint">RPY°</span>
          </div>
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
        <p className="microcopy">
          Drag the colored rings in the viewport or type exact angles.
        </p>
      </>
    )
  } else if (selection?.kind === 'link') {
    const linkIndex = project.links.findIndex((l) => l.id === selection.id)
    const link = linkIndex >= 0 ? project.links[linkIndex] : null
    if (link) {
      const support = link.parentJointId
        ? endpointLabel(project, link.parentJointId)
        : 'Base'
      content = (
        <>
          <div className="inspector-title">
            <span className="badge link">L</span>
            <div>
              <strong>Link {linkLabel(linkIndex + 1)}</strong>
              <span className="inspector-sub">on {support}</span>
            </div>
            <button
              className="btn small danger inspector-remove"
              type="button"
              onClick={() => removeLink(link.id)}
            >
              Remove
            </button>
          </div>
          <div className="rail-divider" />
          <div className="inspector-fields">
            <div className="inspector-field-head">
              <span className="selection-label">Length</span>
              <label className="length-toggle" title="Show numeric link lengths">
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
          <div className="rail-divider" />
          <div className="inspector-fields">
            <div className="inspector-field-head">
              <span className="selection-label">Axis orientation</span>
              <span className="inspector-hint">RPY°</span>
            </div>
            <JointAngles
              key={link.id}
              axis={link.axis}
              onChange={(axis) => updateLink(link.id, { axis })}
            />
          </div>
          <p className="microcopy">
            The link axis is expressed in the parent frame.
          </p>
        </>
      )
    }
  } else if (selection?.kind === 'joint') {
    const index = project.joints.findIndex((j) => j.id === selection.id)
    const joint = index >= 0 ? project.joints[index] : null
    if (joint) {
      content = (
        <>
          <div className="inspector-title">
            <span className={`badge ${joint.type}`}>
              {joint.type === 'revolute' ? 'R' : 'P'}
            </span>
            <div>
              <strong>Joint {jointLabel(index + 1)}</strong>
              <span className="inspector-sub">
                {joint.type === 'revolute' ? 'Revolute' : 'Prismatic'} joint, axis in parent frame
              </span>
            </div>
            <button
              className="btn small danger inspector-remove"
              type="button"
              onClick={() => removeJoint(joint.id)}
            >
              Remove
            </button>
          </div>
          <div className="rail-divider" />
          <div className="inspector-fields">
            <div className="inspector-field-head">
              <span className="selection-label">Axis orientation</span>
              <span className="inspector-hint">RPY°</span>
            </div>
            <JointAngles
              key={joint.id}
              axis={joint.axis}
              onChange={(axis) => updateJoint(joint.id, { axis })}
            />
          </div>
          <p className="microcopy">
            Drag the colored rings in the viewport or type exact angles. The axis is
            expressed in the parent frame.
          </p>
        </>
      )
    }
  }

  return (
    <section className="rail-section inspector-panel">
      <div className="panel-head">
        <h2>Inspector</h2>
        {selection && <span className="inspector-selected">Selected</span>}
      </div>
      {content}
    </section>
  )
}
