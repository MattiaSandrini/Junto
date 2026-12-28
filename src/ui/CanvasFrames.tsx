import { useMemo } from 'react'
import { useAppStore } from '../store'
import { analyseFrames, DH_BASE_FRAME_ID } from '../domain/frames'
import { jointLabel } from '../domain/labels'
import { FrameName } from './FrameName'
import { NumInput } from './NumInput'

const DEG = 180 / Math.PI
const POSITION_FIELDS = ['X', 'Y', 'Z'] as const
const ROTATION_FIELDS = ['RX', 'RY', 'RZ'] as const
const EE_REFERENCE_FRAME_ID = 'frame-ee-reference'

function EyeIcon({ hidden }: { hidden: boolean }) {
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M1.5 8s2.4-4 6.5-4 6.5 4 6.5 4-2.4 4-6.5 4S1.5 8 1.5 8Z" />
      <circle cx="8" cy="8" r="1.8" />
      {hidden && <path d="M3 3l10 10" />}
    </svg>
  )
}

export function CanvasFrameSpine() {
  const project = useAppStore((s) => s.project)
  const q = useAppStore((s) => s.q)
  const selection = useAppStore((s) => s.selection)
  const framesChecked = useAppStore((s) => s.framesChecked)
  const selectFrame = useAppStore((s) => s.selectFrame)
  const hiddenFrameIds = useAppStore((s) => s.hiddenFrameIds)
  const toggleFrameVisibility = useAppStore((s) => s.toggleFrameVisibility)

  const analysis = useMemo(() => analyseFrames(project, q), [project, q])
  const selectedId = selection?.kind === 'frame' ? selection.id : null

  const eye = (id: string, label: string) => {
    const hidden = hiddenFrameIds.includes(id)
    return (
      <button
        type="button"
        className={`feye${hidden ? ' hidden' : ''}`}
        title={hidden ? `Show ${label}` : `Hide ${label}`}
        aria-label={hidden ? `Show ${label}` : `Hide ${label}`}
        onClick={() => toggleFrameVisibility(id)}
      >
        <EyeIcon hidden={hidden} />
      </button>
    )
  }

  const base = analysis.frames.find((status) => status.jointId === null)
  const frame0 = analysis.frame0
  const joints = analysis.frames.filter((status) => status.jointId !== null)

  return (
    <aside className="canvas-spine spine-frames" aria-label="Frames">
      {base && (
        <div
          className={`fchip baseline${hiddenFrameIds.includes(base.frame.id) ? ' off' : ''}`}
        >
          <div className="fchip-main">
            <b><FrameName label={base.label} /></b>
            <span className="ft">Base plate</span>
            <i className="fdot base" />
          </div>
          {eye(base.frame.id, base.label)}
        </div>
      )}

      {project.joints.length > 0 && (() => {
        const state = !framesChecked ? 'pending' : frame0.valid ? 'valid' : 'invalid'
        const selected = selectedId === DH_BASE_FRAME_ID
        return (
          <div
            className={`fchip${selected ? ' selected' : ''}${hiddenFrameIds.includes(DH_BASE_FRAME_ID) ? ' off' : ''}`}
          >
            <button
              type="button"
              className="fchip-main"
              aria-current={selected || undefined}
              onClick={() => selectFrame(DH_BASE_FRAME_ID)}
            >
              <b><FrameName label={frame0.label} /></b>
              <span className="ft">DH base · {jointLabel(1)}</span>
              <i className={`fdot ${state}`} />
            </button>
            {eye(DH_BASE_FRAME_ID, frame0.label)}
          </div>
        )
      })()}

      {joints.map((status) => {
        const state = !framesChecked ? 'pending' : status.valid ? 'valid' : 'invalid'
        const selected = selectedId === status.frame.id
        const hidden = hiddenFrameIds.includes(status.frame.id)
        return (
          <div
            key={status.frame.id}
            className={`fchip${selected ? ' selected' : ''}${hidden ? ' off' : ''}`}
          >
            <button
              type="button"
              className="fchip-main"
              aria-current={selected || undefined}
              onClick={() => selectFrame(status.frame.id)}
            >
              <b><FrameName label={status.label} /></b>
              <span className="ft">On {jointLabel(status.index)}</span>
              <i className={`fdot ${state}`} />
            </button>
            {eye(status.frame.id, status.label)}
          </div>
        )
      })}

      {project.eePlaced && (
        <div
          className={`fchip baseline${
            hiddenFrameIds.includes(EE_REFERENCE_FRAME_ID) ? ' off' : ''
          }`}
        >
          <div className="fchip-main">
            <b><FrameName label="F_e" /></b>
            <span className="ft">Tool reference</span>
            <i className="fdot base" />
          </div>
          {eye(EE_REFERENCE_FRAME_ID, 'F_e')}
        </div>
      )}
    </aside>
  )
}

export function CanvasFrameEditor() {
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

  if (!status) {
    return (
      <div className="sheet-edit-empty">
        Select a frame in the list or in the viewport to edit its pose.
      </div>
    )
  }

  const frame = status.frame
  const isFrame0 = frame.id === DH_BASE_FRAME_ID
  const stateClass = !framesChecked ? 'pending' : status.valid ? 'valid' : 'invalid'
  const stateLabel = !framesChecked ? 'Not checked' : status.valid ? 'Valid' : 'Invalid'

  const setPosition = (i: 0 | 1 | 2, value: number) => {
    const next = [frame.position[0], frame.position[1], frame.position[2]] as [
      number,
      number,
      number,
    ]
    next[i] = value
    updateFrame(frame.id, { position: next })
  }

  const setRotation = (i: 0 | 1 | 2, deg: number) => {
    const next = [frame.rpy[0], frame.rpy[1], frame.rpy[2]] as [number, number, number]
    next[i] = (deg * Math.PI) / 180
    updateFrame(frame.id, { rpy: next })
  }

  return (
    <section className="canvas-frame-editor" aria-label="Frame editor">
      <div className="sheet-edit-head">
        <h3><FrameName label={status.label} /></h3>
        <span className={`frame-status-pill ${stateClass}`}>{stateLabel}</span>
      </div>
      <div className="sheet-attach">
        <span>Attached to</span>
        <b>{isFrame0 ? `${jointLabel(1)} · DH base` : `joint ${jointLabel(status.index)}`}</b>
        <button
          type="button"
          className={`ring-toggle compact${showFrameRings ? ' active' : ''}`}
          onClick={toggleFrameRings}
          title="Show rotation rings (X red · Y green · Z blue)"
        >
          {showFrameRings ? 'Rings on' : 'Rings off'}
        </button>
      </div>

      <div className="sheet-field">
        <span className="sheet-label">Position · local m</span>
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

      <div className="sheet-field">
        <span className="sheet-label">Orientation RPY°</span>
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

      <div className="sheet-rules">
        {!framesChecked ? (
          <span className="rule note">Run DH check to validate this frame.</span>
        ) : status.rules.length === 0 ? (
          <span className="rule ok">✓ No DH rules apply to F₀</span>
        ) : (
          status.rules.map((rule) => (
            <span key={rule.code} className={`rule ${rule.ok ? 'ok' : 'bad'}`}>
              {rule.ok ? '✓' : '✗'} {rule.text}
            </span>
          ))
        )}
      </div>

      <p className="sheet-note">Edits change placement, not the DH columns.</p>
    </section>
  )
}
