import { useAppStore } from '../store'
import { PRISMATIC_TRAVEL } from '../domain/attach'
import { REVOLUTE_LIMIT } from '../domain/limits'
import { NumInput } from './NumInput'

export function DriveHud() {
  const project = useAppStore((s) => s.project)
  const q = useAppStore((s) => s.q)
  const setQ = useAppStore((s) => s.setQ)
  const resetQ = useAppStore((s) => s.resetQ)

  return (
    <section className="rail-section drive-hud">
      <div className="panel-head">
        <h2>Drive</h2>
        <button className="btn small" type="button" onClick={resetQ}>
          Reset
        </button>
      </div>
      {project.joints.length === 0 && (
        <p className="muted">Add a joint to drive the chain.</p>
      )}
      {project.joints.map((joint, i) => {
        const value = q[joint.id] ?? 0
        const isRevolute = joint.type === 'revolute'
        const deg = (value * 180) / Math.PI
        return (
          <div className="drive-row" key={joint.id}>
            <div className="drive-top">
              <span className="drive-name">
                {isRevolute ? 'θ' : 'd'}
                <sub>{i + 1}</sub>
              </span>
              {isRevolute ? (
                <div className="drive-field">
                  <NumInput
                    ariaLabel={`Joint ${i + 1} angle`}
                    value={deg}
                    step={1}
                    min={-(REVOLUTE_LIMIT * 180) / Math.PI}
                    max={(REVOLUTE_LIMIT * 180) / Math.PI}
                    onChange={(nextDeg) => setQ(joint.id, (nextDeg * Math.PI) / 180)}
                  />
                  <span className="drive-unit">°</span>
                </div>
              ) : (
                <div className="drive-field">
                  <NumInput
                    ariaLabel={`Joint ${i + 1} displacement`}
                    value={value}
                    step={0.01}
                    min={-PRISMATIC_TRAVEL}
                    max={PRISMATIC_TRAVEL}
                    onChange={(next) => setQ(joint.id, next)}
                  />
                </div>
              )}
            </div>
            {isRevolute ? (
              <input
                type="range"
                aria-label={`Joint ${i + 1} angle slider`}
                min={-180}
                max={180}
                step={1}
                value={deg}
                onChange={(e) => setQ(joint.id, (Number(e.target.value) * Math.PI) / 180)}
              />
            ) : (
              <input
                type="range"
                aria-label={`Joint ${i + 1} displacement slider`}
                min={-PRISMATIC_TRAVEL}
                max={PRISMATIC_TRAVEL}
                step={0.01}
                value={value}
                onChange={(e) => setQ(joint.id, Number(e.target.value))}
              />
            )}
          </div>
        )
      })}
    </section>
  )
}
