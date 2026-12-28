import { useState } from 'react'
import { useAppStore } from '../store'
import { jointLabel, linkLabel } from '../domain/labels'
import { NumInput } from './NumInput'
import { JointAngles } from './JointAngles'

const DEG = 180 / Math.PI

function SelectionEditor() {
  const project = useAppStore((s) => s.project)
  const selection = useAppStore((s) => s.selection)
  const updateJoint = useAppStore((s) => s.updateJoint)
  const updateLink = useAppStore((s) => s.updateLink)
  const updateToolRpy = useAppStore((s) => s.updateToolRpy)
  const removeJoint = useAppStore((s) => s.removeJoint)
  const removeLink = useAppStore((s) => s.removeLink)
  const removeEndEffector = useAppStore((s) => s.removeEndEffector)
  const [showLength, setShowLength] = useState(false)

  if (!selection) return null

  if (selection.kind === 'joint') {
    const index = project.joints.findIndex((j) => j.id === selection.id)
    const joint = project.joints[index]
    if (!joint) return null
    return (
      <div className="fg-editor" aria-label="Joint inspector">
        <div className="fg-editor-head">
          <b>{jointLabel(index + 1)}</b>
          <button
            type="button"
            className="fg-x"
            aria-label={`Remove ${jointLabel(index + 1)}`}
            onClick={() => removeJoint(joint.id)}
          >
            Remove
          </button>
        </div>
        <span className="fg-lbl">Axis in the parent frame</span>
        <JointAngles
          axis={joint.axis}
          onChange={(axis) => updateJoint(joint.id, { axis })}
        />
      </div>
    )
  }

  if (selection.kind === 'link') {
    const index = project.links.findIndex((l) => l.id === selection.id)
    const link = project.links[index]
    if (!link) return null
    const ownerJoint = link.parentJointId
      ? project.joints.find((j) => j.id === link.parentJointId)
      : null
    const ownerIndex = ownerJoint ? project.joints.indexOf(ownerJoint) : -1
    const owner = ownerIndex >= 0 ? jointLabel(ownerIndex + 1) : 'base'
    return (
      <div className="fg-editor" aria-label="Link inspector">
        <div className="fg-editor-head">
          <b>{linkLabel(index + 1)}</b>
          <button
            type="button"
            className="fg-x"
            aria-label={`Remove ${linkLabel(index + 1)}`}
            onClick={() => removeLink(link.id)}
          >
            Remove
          </button>
        </div>
        <p className="fg-editor-sub">link on {owner}</p>
        <span className="fg-lbl">Axis in the parent frame</span>
        <JointAngles
          axis={link.axis}
          onChange={(axis) => updateLink(link.id, { axis })}
        />
        <div className="fg-editor-tools">
          <button
            type="button"
            className={`fg-toggle${showLength ? ' on' : ''}`}
            aria-pressed={showLength}
            onClick={() => setShowLength((v) => !v)}
            title="Edit the link length"
          >
            {showLength ? 'Length on' : 'Length off'}
          </button>
        </div>
        {showLength && (
          <>
            <span className="fg-lbl">Length · m</span>
            <div className="fg-fieldrow">
              <span className="fg-sym">L</span>
              <NumInput
                value={link.length}
                step={0.01}
                min={0.05}
                max={1.5}
                ariaLabel="Link length"
                onChange={(value) => updateLink(link.id, { length: value })}
              />
              <span className="fg-unit">m</span>
            </div>
            <input
              className="fg-range"
              type="range"
              aria-label="Link length slider"
              min={0.05}
              max={1.5}
              step={0.01}
              value={link.length}
              onChange={(e) => updateLink(link.id, { length: Number(e.target.value) })}
            />
          </>
        )}
      </div>
    )
  }

  if (selection.kind === 'ee') {
    if (!project.eePlaced) return null
    const rpy = project.tool.rpy ?? [0, 0, 0]
    const setRotation = (i: 0 | 1 | 2, deg: number) => {
      const next = [rpy[0], rpy[1], rpy[2]] as [number, number, number]
      next[i] = (deg * Math.PI) / 180
      updateToolRpy(next)
    }
    return (
      <div className="fg-editor" aria-label="Tool inspector">
        <div className="fg-editor-head">
          <b>Tool</b>
          <button
            type="button"
            className="fg-x"
            aria-label="Remove tool"
            onClick={removeEndEffector}
          >
            Remove
          </button>
        </div>
        <p className="fg-editor-sub">Fₑ · end effector orientation</p>
        <span className="fg-lbl">RPY° · drag the rings to aim</span>
        <div className="vec3">
          {(['RX', 'RY', 'RZ'] as const).map((label, i) => (
            <label key={label} className="field">
              <span className={`axis-tag axis-${['x', 'y', 'z'][i]}`}>{label}°</span>
              <NumInput
                value={rpy[i] * DEG}
                step={5}
                onChange={(n) => setRotation(i as 0 | 1 | 2, n)}
              />
            </label>
          ))}
        </div>
      </div>
    )
  }

  return null
}

/** Right-hand card showing the inspector of the selected part (Builder). */
export function SelectionPanel() {
  const selection = useAppStore((s) => s.selection)
  const project = useAppStore((s) => s.project)
  const placedEe = project.eePlaced
  if (!selection) return null
  if (selection.kind === 'ee' && !placedEe) return null
  return (
    <aside className="fg-panel fg-insp" aria-label="Selection">
      <SelectionEditor key={`${selection.kind}-${'id' in selection ? selection.id : 'tool'}`} />
    </aside>
  )
}
