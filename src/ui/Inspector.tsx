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
    <div className="insp-empty">
      <p>Select a joint, a link or the tool in the viewport or in the chain.</p>
      <p className="insp-empty-hint">Right-click a face to attach the next element.</p>
    </div>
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
        <div className="sel-name">
          <strong>Tool</strong>
          <span>end effector</span>
        </div>
        <div className="insp-field-label">Orientation, local RPY°</div>
        <div className="vec3">
          {(['RX', 'RY', 'RZ'] as const).map((label, i) => (
            <label key={label} className="field">
              <span className={`axis-tag axis-${['x', 'y', 'z'][i]}`}>{label}</span>
              <NumInput
                ariaLabel={`Tool ${label}`}
                value={(rpy[i] * 180) / Math.PI}
                step={5}
                onChange={(n) => setRpy(i as 0 | 1 | 2, n)}
              />
            </label>
          ))}
        </div>
        <div className="hint-note">Drag the coloured rings in the viewport, or type exact angles.</div>
        <button className="btn-danger" type="button" onClick={removeEndEffector}>
          Remove tool
        </button>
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
          <div className="sel-name">
            <strong>{linkLabel(linkIndex + 1)}</strong>
            <span>on {support}</span>
          </div>
          <div className="insp-field-label-row">
            <span className="insp-field-label">Length</span>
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
                ariaLabel="Link length"
                value={link.length}
                step={0.05}
                min={0.05}
                onChange={(length) => updateLink(link.id, { length })}
              />
            ) : (
              <span className="symbolic-length">{linkLabel(linkIndex + 1)}</span>
            )}
          </div>
          <div className="insp-field-label">Axis orientation</div>
          <JointAngles
            key={link.id}
            axis={link.axis}
            onChange={(axis) => updateLink(link.id, { axis })}
          />
          <div className="hint-note">The link axis is expressed in the parent frame.</div>
          <button className="btn-danger" type="button" onClick={() => removeLink(link.id)}>
            Remove link
          </button>
        </>
      )
    }
  } else if (selection?.kind === 'joint') {
    const index = project.joints.findIndex((j) => j.id === selection.id)
    const joint = index >= 0 ? project.joints[index] : null
    if (joint) {
      content = (
        <>
          <div className="sel-name">
            <strong>{jointLabel(index + 1)}</strong>
            <span>{joint.type === 'revolute' ? 'revolute' : 'prismatic'}</span>
            <span className={`badge ${joint.type}`}>
              {joint.type === 'revolute' ? 'R' : 'P'}
            </span>
          </div>
          <div className="insp-field-label">Axis orientation</div>
          <JointAngles
            key={joint.id}
            axis={joint.axis}
            onChange={(axis) => updateJoint(joint.id, { axis })}
          />
          <div className="insp-offset">
            <span>Offset in parent frame</span>
            <b>
              {joint.offset.map((v) => v.toFixed(2)).join(', ')} m
            </b>
          </div>
          <div className="hint-note">Axis expressed in the parent frame.</div>
          <button className="btn-danger" type="button" onClick={() => removeJoint(joint.id)}>
            Remove joint
          </button>
        </>
      )
    }
  }

  return (
    <section className="inspector-panel" aria-label="Inspector">
      <div className="insp-head">
        <h2 className="insp-title">Inspector</h2>
        {selection && <span className="insp-tag">selected</span>}
      </div>
      {content}
    </section>
  )
}
