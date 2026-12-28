import { useAppStore } from '../store'
import { PRISMATIC_TRAVEL } from '../domain/attach'
import { clampJointValue, REVOLUTE_LIMIT } from '../domain/limits'
import { jointLabel, linkLabel } from '../domain/labels'
import { NumInput } from './NumInput'
import { JointAngles } from './JointAngles'
import { fmt } from './format'

const DEG = 180 / Math.PI

function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      className="tray-x"
      title={`Remove ${label}`}
      aria-label={`Remove ${label}`}
      onClick={onClick}
    >
      ×
    </button>
  )
}

export function CanvasTray() {
  const project = useAppStore((s) => s.project)
  const q = useAppStore((s) => s.q)
  const selection = useAppStore((s) => s.selection)
  const setQ = useAppStore((s) => s.setQ)
  const updateJoint = useAppStore((s) => s.updateJoint)
  const updateLink = useAppStore((s) => s.updateLink)
  const updateToolRpy = useAppStore((s) => s.updateToolRpy)
  const removeJoint = useAppStore((s) => s.removeJoint)
  const removeLink = useAppStore((s) => s.removeLink)
  const removeEndEffector = useAppStore((s) => s.removeEndEffector)

  if (!selection) {
    return (
      <div className="canvas-tray tray-empty">
        Select a joint, link or tool to edit it
      </div>
    )
  }

  if (selection.kind === 'joint') {
    const index = project.joints.findIndex((j) => j.id === selection.id)
    const joint = project.joints[index]
    if (!joint) return null
    const value = q[joint.id] ?? 0
    const isRevolute = joint.type === 'revolute'
    const limit = isRevolute ? REVOLUTE_LIMIT : PRISMATIC_TRAVEL
    const inputValue = isRevolute ? value * DEG : value
    const symbol = isRevolute ? `θ${jointLabel(index + 1).slice(1)}` : `d${jointLabel(index + 1).slice(1)}`
    const unit = isRevolute ? '°' : 'm'
    const setValue = (next: number) => {
      const radiansOrMeters = isRevolute ? (next * Math.PI) / 180 : next
      setQ(joint.id, clampJointValue(joint, radiansOrMeters))
    }
    return (
      <div className="canvas-tray" aria-label="Joint inspector">
        <div className="tray-id">
          <span className="tray-badge">{`J${index + 1}`}</span>
          <div className="tray-name">
            <b>{isRevolute ? 'revolute' : 'prismatic'}</b>
            <span>
              offset {fmt(joint.offset[0], 2)}, {fmt(joint.offset[1], 2)},{' '}
              {fmt(joint.offset[2], 2)} m
            </span>
          </div>
        </div>

        <div className="tray-slider">
          <div className="tray-val">
            <span className="tray-symbol">{symbol}</span>
            <NumInput
              value={inputValue}
              step={isRevolute ? 5 : 0.01}
              min={isRevolute ? -180 : -limit}
              max={isRevolute ? 180 : limit}
              ariaLabel={`${symbol} value`}
              onChange={setValue}
            />
            <span className="tray-unit">{unit}</span>
          </div>
          <input
            className="tray-range"
            type="range"
            aria-label={`${symbol} slider`}
            min={isRevolute ? -limit : -limit}
            max={isRevolute ? limit : limit}
            step={isRevolute ? Math.PI / 180 : 0.01}
            value={value}
            onChange={(e) => setQ(joint.id, Number(e.target.value))}
          />
        </div>

        <div className="tray-axis" title="Axis in the parent frame">
          <JointAngles
            axis={joint.axis}
            onChange={(axis) => updateJoint(joint.id, { axis })}
          />
        </div>

        <RemoveButton
          label={jointLabel(index + 1)}
          onClick={() => removeJoint(joint.id)}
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
      <div className="canvas-tray" aria-label="Link inspector">
        <div className="tray-id">
          <span className="tray-badge link">{linkLabel(index + 1)}</span>
          <div className="tray-name">
            <b>link</b>
            <span>on {owner}</span>
          </div>
        </div>

        <div className="tray-slider">
          <div className="tray-val">
            <span className="tray-symbol">L</span>
            <NumInput
              value={link.length}
              step={0.01}
              min={0.05}
              max={1.5}
              ariaLabel="Link length"
              onChange={(value) => updateLink(link.id, { length: value })}
            />
            <span className="tray-unit">m</span>
          </div>
          <input
            className="tray-range"
            type="range"
            aria-label="Link length slider"
            min={0.05}
            max={1.5}
            step={0.01}
            value={link.length}
            onChange={(e) => updateLink(link.id, { length: Number(e.target.value) })}
          />
        </div>

        <div className="tray-axis" title="Link axis in the parent frame">
          <JointAngles
            axis={link.axis}
            onChange={(axis) => updateLink(link.id, { axis })}
          />
        </div>

        <RemoveButton
          label={linkLabel(index + 1)}
          onClick={() => removeLink(link.id)}
        />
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
      <div className="canvas-tray" aria-label="Tool inspector">
        <div className="tray-id">
          <span className="tray-badge tool">EE</span>
          <div className="tray-name">
            <b>Tool</b>
            <span>F_e · end effector</span>
          </div>
        </div>

        <div className="tray-toolnote">Drag the orientation rings to aim the tool.</div>

        <div className="tray-axis" title="Tool orientation RPY">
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

        <RemoveButton label="tool" onClick={removeEndEffector} />
      </div>
    )
  }

  return null
}
