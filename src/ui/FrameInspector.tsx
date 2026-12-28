import { useMemo } from 'react'
import { useAppStore } from '../store'
import { analyseFrames, canonicalFrameLocals, DH_BASE_FRAME_ID } from '../domain/frames'
import {
  add,
  column,
  dot,
  rotationFromRpy,
  sub,
  transformDirection,
  type Vec3,
} from '../domain/math'
import { jointLabel } from '../domain/labels'
import { FrameName } from './FrameName'
import { frameState, frameStateLabel } from './frameState'
import { NumInput } from './NumInput'

const DEG = 180 / Math.PI
const ROTATION_FIELDS = ['RX', 'RY', 'RZ'] as const
const POSITION_FIELDS = ['X', 'Y', 'Z'] as const

/** Right-hand card with the pose editor and DH rule checklist of a frame. */
export function FrameInspector() {
  const project = useAppStore((s) => s.project)
  const q = useAppStore((s) => s.q)
  const selection = useAppStore((s) => s.selection)
  const framesChecked = useAppStore((s) => s.framesChecked)
  const showFrameRings = useAppStore((s) => s.showFrameRings)
  const toggleFrameRings = useAppStore((s) => s.toggleFrameRings)
  const updateFrame = useAppStore((s) => s.updateFrame)

  const analysis = useMemo(() => analyseFrames(project, q), [project, q])
  const canonical = useMemo(() => canonicalFrameLocals(project, q), [project, q])

  const frameId = selection?.kind === 'frame' ? selection.id : null
  const status = frameId
    ? frameId === DH_BASE_FRAME_ID
      ? analysis.frame0
      : analysis.frames.find((f) => f.frame.id === frameId)
    : undefined
  const frame = status?.frame

  if (!status || !frame) return null

  const isFrame0 = frame.id === DH_BASE_FRAME_ID

  // XYZ are measured from the frame's own origin (its canonical pose on the
  // joint), along the frame's own axes: a freshly placed frame reads 0,0,0.
  const origin = isFrame0 ? canonical[0] : canonical[status.index]
  const basePosition: Vec3 = origin?.position ?? [0, 0, 0]
  const rotation = rotationFromRpy(frame.rpy)
  const rawDelta = sub(frame.position, basePosition)
  const delta: Vec3 = [
    dot(column(rotation, 0), rawDelta),
    dot(column(rotation, 1), rawDelta),
    dot(column(rotation, 2), rawDelta),
  ].map((v) => (Math.abs(v) < 1e-6 ? 0 : v)) as Vec3

  const setPosition = (i: 0 | 1 | 2, value: number) => {
    const next = [delta[0], delta[1], delta[2]] as [number, number, number]
    next[i] = value
    const offset: Vec3 = [next[0], next[1], next[2]]
    const position = add(basePosition, transformDirection(rotation, offset))
    updateFrame(frame.id, { position })
  }

  const setRotation = (i: 0 | 1 | 2, deg: number) => {
    const next = [frame.rpy[0], frame.rpy[1], frame.rpy[2]] as [number, number, number]
    next[i] = (deg * Math.PI) / 180
    updateFrame(frame.id, { rpy: next })
  }

  return (
    <aside className="fg-panel fg-insp" aria-label="Frame inspector">
      <div className="fg-editor" aria-label="Frame editor">
        <div className="fg-editor-head">
          <b>
            <FrameName label={status.label} />
          </b>
          <span className={`fg-state ${frameState(status.valid, framesChecked)}`}>
            {frameStateLabel(frameState(status.valid, framesChecked))}
          </span>
        </div>
        <p className="fg-editor-sub">
          Attached to{' '}
          <b>{isFrame0 ? `${jointLabel(1)} · DH base` : `joint ${jointLabel(status.index)}`}</b>
        </p>

        <span className="fg-lbl">XYZ · m</span>
        <div className="vec3">
          {POSITION_FIELDS.map((label, i) => (
            <label key={label} className="field">
              <span>{label}</span>
              <NumInput
                value={delta[i]}
                step={0.05}
                onChange={(n) => setPosition(i as 0 | 1 | 2, n)}
              />
            </label>
          ))}
        </div>

        <span className="fg-lbl spaced">RPY°</span>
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

        <div className="fg-editor-tools">
          <button
            type="button"
            className={`fg-toggle${showFrameRings ? ' on' : ''}`}
            onClick={toggleFrameRings}
            title="Show rotation rings (X red · Y green · Z blue)"
            aria-pressed={showFrameRings}
          >
            Rotation rings
          </button>
        </div>

        <div className="fg-rules">
          {!framesChecked ? null : status.rules.length === 0 ? (
            <p className="ok">✓ No DH rules apply to F₀</p>
          ) : (
            status.rules.map((rule) => (
              <p key={rule.code} className={rule.ok ? 'ok' : 'bad'}>
                {rule.ok ? '✓' : '✗'} {rule.text}
              </p>
            ))
          )}
        </div>
      </div>
    </aside>
  )
}
