import { useAppStore } from '../store'
import { PRISMATIC_TRAVEL } from '../domain/attach'
import { clampJointValue, REVOLUTE_LIMIT } from '../domain/limits'
import { subscript } from '../domain/labels'
import { fmt } from './format'

const DEG = 180 / Math.PI

function Drive({
  id,
  symbol,
  isRevolute,
  value,
  onChange,
}: {
  id: string
  symbol: string
  isRevolute: boolean
  value: number
  onChange: (value: number) => void
}) {
  const limit = isRevolute ? REVOLUTE_LIMIT : PRISMATIC_TRAVEL
  return (
    <div className="fg-drv">
      <label htmlFor={`drive-${id}`}>{symbol}</label>
      <input
        id={`drive-${id}`}
        type="range"
        min={-limit}
        max={limit}
        step={isRevolute ? Math.PI / 180 : 0.01}
        value={value}
        aria-label={`${symbol} drive`}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <output>
        {isRevolute ? `${fmt(value * DEG, 0)}°` : `${fmt(value, 2)} m`}
      </output>
    </div>
  )
}

/** Detached bottom-centre table with the joint drive sliders. */
export function DrivesPanel() {
  const project = useAppStore((s) => s.project)
  const q = useAppStore((s) => s.q)
  const setQ = useAppStore((s) => s.setQ)
  const resetQ = useAppStore((s) => s.resetQ)

  const anyDrive = project.joints.some((j) => Math.abs(q[j.id] ?? 0) > 1e-9)

  return (
    <aside className="fg-panel fg-drives-panel" aria-label="Joint drives">
      <div className="fg-drives-head">
        <h3>Joint drives</h3>
        {anyDrive && (
          <button type="button" className="fg-x" onClick={resetQ}>
            Reset
          </button>
        )}
      </div>
      {project.joints.length === 0 ? (
        <p className="fg-note">Add a joint to get its drive.</p>
      ) : (
        project.joints.map((joint, index) => {
          const isRevolute = joint.type === 'revolute'
          const value = q[joint.id] ?? 0
          const symbol = `${isRevolute ? 'θ' : 'd'}${subscript(index + 1)}`
          return (
            <Drive
              key={joint.id}
              id={joint.id}
              symbol={symbol}
              isRevolute={isRevolute}
              value={value}
              onChange={(next) => setQ(joint.id, clampJointValue(joint, next))}
            />
          )
        })
      )}
    </aside>
  )
}
