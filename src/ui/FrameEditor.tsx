import { FrameName } from './FrameName'
import { useMemo } from 'react'
import { useAppStore } from '../store'
import { analyseFrames, DH_BASE_FRAME_ID } from '../domain/frames'
import { NumInput } from './NumInput'
import { jointLabel } from './format'

const DEG = 180 / Math.PI

const POSITION_FIELDS = ['X', 'Y', 'Z'] as const
const ROTATION_FIELDS = ['RX', 'RY', 'RZ'] as const

export function FrameEditor() {
  const project = useAppStore((s) => s.project)
  const q = useAppStore((s) => s.q)
  const selection = useAppStore((s) => s.selection)
  const framesChecked = useAppStore((s) => s.framesChecked)
  const showFrameRings = useAppStore((s) => s.showFrameRings)
  const toggleFrameRings = useAppStore((s) => s.toggleFrameRings)
  const updateFrame = useAppStore((s) => s.updateFrame)

  const frameId = selection?.kind === 'frame' ? selection.id : null
  const analysis = useMemo(() => analyseFrames(project, q), [project, q])
  const status = frameId
    ? frameId === DH_BASE_FRAME_ID
      ? analysis.frame0
      : analysis.frames.find((f) => f.frame.id === frameId)
    : undefined
  if (!status) return null
  const frame = status.frame
  const isFrame0 = frame.id === DH_BASE_FRAME_ID

  const setPosition = (i: 0 | 1 | 2, value: number) => {
    const next = [...frame.position] as [number, number, number]
    next[i] = value
    updateFrame(frame.id, { position: next })
  }

  const setRotation = (i: 0 | 1 | 2, deg: number) => {
    const next = [...frame.rpy] as [number, number, number]
    next[i] = (deg * Math.PI) / 180
    updateFrame(frame.id, { rpy: next })
  }

  const stateLabel = !framesChecked
    ? 'Not checked'
    : status.valid
      ? 'Valid'
      : 'Invalid'

  return (
    <section className="frame-editor">
      <div className="frame-editor-head">
        <div className="selection-id">
          <span className="badge frame"><FrameName label={status.label} /></span>
          <strong>
            {isFrame0
              ? 'DH base frame'
              : status.jointId === null
                ? 'Base frame'
                : `Frame on ${jointLabel(status.index)}`}
          </strong>
          <span className="muted">
            {isFrame0
              ? `local to ${jointLabel(1)} base`
              : status.jointId === null
                ? 'world'
                : 'local to joint'}
          </span>
        </div>
        <span
          className={`frame-status-pill ${
            !framesChecked ? 'pending' : status.valid ? 'valid' : 'invalid'
          }`}
        >
          {stateLabel}
        </span>
      </div>

      <div className="frame-editor-grid">
        <div className="frame-field-group">
          <span className="selection-label">Position · local (m)</span>
          <div className="vec3">
            {POSITION_FIELDS.map((label, i) => (
              <label key={label} className="field">
                <span>{label}</span>
                <NumInput
                  value={frame.position[i]}
                  step={0.05}
                  onChange={(n) => setPosition(i as 0 | 1 | 2, n)}
                />
              </label>
            ))}
          </div>
        </div>

        <div className="frame-field-group">
          <div className="frame-field-head">
            <span className="selection-label">Orientation RPY°</span>
            <button
              type="button"
              className={`ring-toggle ${showFrameRings ? 'active' : ''}`}
              onClick={toggleFrameRings}
              title="Show rotation rings (X red · Y green · Z blue)"
            >
              {showFrameRings ? 'Rotate rings: on' : 'Rotate rings'}
            </button>
          </div>
          <div className="vec3">
            {ROTATION_FIELDS.map((label, i) => (
              <label key={label} className="field">
                <span className={`axis-tag axis-${['x', 'y', 'z'][i]}`}>{label}°</span>
                <NumInput
                  value={frame.rpy[i] * DEG}
                  step={5}
                  onChange={(n) => setRotation(i as 0 | 1 | 2, n)}
                />
              </label>
            ))}
          </div>
        </div>

      </div>

      <div className="frame-rules">
        {!framesChecked ? (
          <span className="rule note">
            Not checked yet · place the frames, then run DH check
          </span>
        ) : status.rules.length === 0 ? (
          <span className="rule ok">✓ No DH constraint on the base frame</span>
        ) : (
          status.rules.map((rule) => (
            <span key={rule.code} className={`rule ${rule.ok ? 'ok' : 'bad'}`}>
              {rule.ok ? '✓' : '✗'} {rule.text}
            </span>
          ))
        )}
        {framesChecked && !status.valid && (
          <span className="rule note">
            DH params are projected · residual stays visible
          </span>
        )}
      </div>
    </section>
  )
}
