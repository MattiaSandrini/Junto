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
  const totalFrames =
    (base ? 1 : 0) + (project.joints.length > 0 ? 1 : 0) + joints.length + (project.eePlaced ? 1 : 0)

  return (
    <aside className="canvas-spine chain-box frames-box" aria-label="Frames">
      <header className="chain-head">
        <h2>Frames</h2>
        <span className="chain-count">{totalFrames} frames</span>
      </header>

      <ul className="chain-list frames-list">
        {base && (
          <li
            className={`chain-row${hiddenFrameIds.includes(base.frame.id) ? ' off' : ''}`}
          >
            <div className="chain-row-main static">
              <span className="chain-badge frame-base">B</span>
              <span className="chain-row-copy">
                <b><FrameName label={base.label} /></b>
                <em>Base plate</em>
              </span>
              <i className="fdot base" title="Reference frame" />
            </div>
            {eye(base.frame.id, base.label)}
          </li>
        )}

        {project.joints.length > 0 && (() => {
          const state = !framesChecked ? 'pending' : frame0.valid ? 'valid' : 'invalid'
          const selected = selectedId === DH_BASE_FRAME_ID
          const stateLabel = !framesChecked ? 'Not checked' : frame0.valid ? 'Valid' : 'Invalid'
          return (
            <li
              className={`chain-row${selected ? ' selected' : ''}${
                hiddenFrameIds.includes(DH_BASE_FRAME_ID) ? ' off' : ''
              }`}
            >
              <button
                type="button"
                className="chain-row-main"
                aria-current={selected || undefined}
                onClick={() => selectFrame(DH_BASE_FRAME_ID)}
              >
                <span className="chain-badge frame-zero">0</span>
                <span className="chain-row-copy">
                  <b><FrameName label={frame0.label} /></b>
                  <em>DH base · {jointLabel(1)}</em>
                </span>
                <i className={`fdot ${state}`} title={stateLabel} />
              </button>
              {eye(DH_BASE_FRAME_ID, frame0.label)}
            </li>
          )
        })()}

        {joints.map((status) => {
          const state = !framesChecked ? 'pending' : status.valid ? 'valid' : 'invalid'
          const stateLabel = !framesChecked ? 'Not checked' : status.valid ? 'Valid' : 'Invalid'
          const selected = selectedId === status.frame.id
          const hidden = hiddenFrameIds.includes(status.frame.id)
          return (
            <li
              key={status.frame.id}
              className={`chain-row${selected ? ' selected' : ''}${hidden ? ' off' : ''}`}
            >
              <button
                type="button"
                className="chain-row-main"
                aria-current={selected || undefined}
                onClick={() => selectFrame(status.frame.id)}
              >
                <span className="chain-badge frame-joint">{status.index}</span>
                <span className="chain-row-copy">
                  <b><FrameName label={status.label} /></b>
                  <em>On {jointLabel(status.index)}</em>
                </span>
                <i className={`fdot ${state}`} title={stateLabel} />
              </button>
              {eye(status.frame.id, status.label)}
            </li>
          )
        })}

        {project.eePlaced && (
          <li
            className={`chain-row${
              hiddenFrameIds.includes(EE_REFERENCE_FRAME_ID) ? ' off' : ''
            }`}
          >
            <div className="chain-row-main static">
              <span className="chain-badge frame-ee">E</span>
              <span className="chain-row-copy">
                <b><FrameName label="F_e" /></b>
                <em>Tool reference</em>
              </span>
              <i className="fdot base" title="Reference frame" />
            </div>
            {eye(EE_REFERENCE_FRAME_ID, 'F_e')}
          </li>
        )}
      </ul>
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
