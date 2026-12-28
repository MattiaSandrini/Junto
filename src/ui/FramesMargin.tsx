import { useMemo } from 'react'
import { useAppStore } from '../store'
import { analyseFrames, DH_BASE_FRAME_ID } from '../domain/frames'
import { jointLabel } from '../domain/labels'
import { FrameName } from './FrameName'
import { frameState, frameStateLabel } from './frameState'

const EE_REFERENCE_FRAME_ID = 'frame-ee-reference'

function EyeIcon({ hidden }: { hidden: boolean }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M1.5 8s2.4-4 6.5-4 6.5 4 6.5 4-2.4 4-6.5 4S1.5 8 1.5 8Z" />
      <circle cx="8" cy="8" r="1.8" />
      {hidden && <path d="M3 3l10 10" />}
    </svg>
  )
}

export function FramesMargin() {
  const project = useAppStore((s) => s.project)
  const q = useAppStore((s) => s.q)
  const selection = useAppStore((s) => s.selection)
  const framesChecked = useAppStore((s) => s.framesChecked)
  const hiddenFrameIds = useAppStore((s) => s.hiddenFrameIds)
  const selectFrame = useAppStore((s) => s.selectFrame)
  const toggleFrameVisibility = useAppStore((s) => s.toggleFrameVisibility)
  const setHiddenFrames = useAppStore((s) => s.setHiddenFrames)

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
  const allIds = [
    base?.frame.id,
    DH_BASE_FRAME_ID,
    ...joints.map((item) => item.frame.id),
    project.eePlaced ? EE_REFERENCE_FRAME_ID : undefined,
  ].filter((id): id is string => Boolean(id))

  return (
    <aside className="fg-panel" aria-label="Frames">
      <div className="fg-sec">
        <h3>Frames</h3>
        <span className="fg-sec-actions">
          {hiddenFrameIds.length > 0 && (
            <button type="button" className="fg-link-btn sm" onClick={() => setHiddenFrames([])}>
              Show all
            </button>
          )}
          {allIds.some((id) => !hiddenFrameIds.includes(id)) && (
            <button
              type="button"
              className="fg-link-btn sm"
              onClick={() => setHiddenFrames(allIds)}
            >
              Hide all
            </button>
          )}
        </span>
      </div>

      <ul className="fg-flist">
        {base && (
          <li className={hiddenFrameIds.includes(base.frame.id) ? 'off' : ''}>
            <div className="fg-frame-btn static">
              <span className="fn">
                <FrameName label={base.label} />
              </span>
              <span className="ft">Base reference</span>
            </div>
            {eye(base.frame.id, base.label)}
          </li>
        )}

        {project.joints.length > 0 && (() => {
          const state = frameState(frame0.valid, framesChecked)
          const selected = selectedId === DH_BASE_FRAME_ID
          return (
            <li
              className={`${selected ? 'sel ' : ''}${
                hiddenFrameIds.includes(DH_BASE_FRAME_ID) ? 'off' : ''
              }`}
            >
              <button
                type="button"
                className="fg-frame-btn"
                aria-current={selected || undefined}
                onClick={() => selectFrame(DH_BASE_FRAME_ID)}
              >
                <span className="fn">
                  <FrameName label={frame0.label} />
                </span>
                <span className="ft">
                  <i className={`fdot ${state}`} title={frameStateLabel(state)} />
                  DH base · {jointLabel(1)}
                </span>
              </button>
              {eye(DH_BASE_FRAME_ID, frame0.label)}
            </li>
          )
        })()}

        {joints.map((item) => {
          const state = frameState(item.valid, framesChecked)
          const selected = selectedId === item.frame.id
          const hidden = hiddenFrameIds.includes(item.frame.id)
          return (
            <li key={item.frame.id} className={`${selected ? 'sel ' : ''}${hidden ? 'off' : ''}`}>
              <button
                type="button"
                className="fg-frame-btn"
                aria-current={selected || undefined}
                onClick={() => selectFrame(item.frame.id)}
              >
                <span className="fn">
                  <FrameName label={item.label} />
                </span>
                <span className="ft">
                  <i className={`fdot ${state}`} title={frameStateLabel(state)} />
                  On {jointLabel(item.index)}
                </span>
              </button>
              {eye(item.frame.id, item.label)}
            </li>
          )
        })}

        {project.eePlaced && (
          <li className={hiddenFrameIds.includes(EE_REFERENCE_FRAME_ID) ? 'off' : ''}>
            <div className="fg-frame-btn static">
              <span className="fn">
                <FrameName label="F_e" />
              </span>
              <span className="ft">Tool reference</span>
            </div>
            {eye(EE_REFERENCE_FRAME_ID, 'F_e')}
          </li>
        )}
      </ul>
    </aside>
  )
}
