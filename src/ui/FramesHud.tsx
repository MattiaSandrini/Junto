import { FrameName } from './FrameName'
import { useMemo } from 'react'
import { useAppStore } from '../store'
import { analyseFrames, DH_BASE_FRAME_ID } from '../domain/frames'
import { jointLabel } from '../domain/labels'

function EyeIcon({ hidden }: { hidden: boolean }) {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M1.5 8s2.4-4 6.5-4 6.5 4 6.5 4-2.4 4-6.5 4S1.5 8 1.5 8Z" />
      <circle cx="8" cy="8" r="1.8" />
      {hidden && <path d="M3 3l10 10" />}
    </svg>
  )
}

export function FramesHud() {
  const project = useAppStore((s) => s.project)
  const q = useAppStore((s) => s.q)
  const selection = useAppStore((s) => s.selection)
  const framesChecked = useAppStore((s) => s.framesChecked)
  const selectFrame = useAppStore((s) => s.selectFrame)
  const hiddenFrameIds = useAppStore((s) => s.hiddenFrameIds)
  const toggleFrameVisibility = useAppStore((s) => s.toggleFrameVisibility)
  const setHiddenFrames = useAppStore((s) => s.setHiddenFrames)

  const analysis = useMemo(() => analyseFrames(project, q), [project, q])
  const selectedId = selection?.kind === 'frame' ? selection.id : null

  const eyeButton = (id: string, label: string) => {
    const hidden = hiddenFrameIds.includes(id)
    return (
      <button
        type="button"
        className={`frame-eye${hidden ? ' hidden' : ''}`}
        title={hidden ? `Show ${label}` : `Hide ${label}`}
        aria-label={hidden ? `Show ${label}` : `Hide ${label}`}
        onClick={() => toggleFrameVisibility(id)}
      >
        <EyeIcon hidden={hidden} />
      </button>
    )
  }

  const allFrameIds = [
    ...(project.joints.length > 0 ? [DH_BASE_FRAME_ID] : []),
    ...analysis.frames.map((f) => f.frame.id),
    ...(project.eePlaced ? ['frame-ee-reference'] : []),
  ]
  const allVisible = allFrameIds.every((id) => !hiddenFrameIds.includes(id))

  const toggleAll = () => {
    if (allVisible) setHiddenFrames(allFrameIds)
    else setHiddenFrames([])
  }

  return (
    <section className="rail-section frames-hud">
      <div className="panel-head">
        <h2>Frames</h2>
        <span className="frames-head-right">
          <span className="frames-count">
            {framesChecked
              ? `${analysis.validCount}/${analysis.validCount + analysis.invalidCount} DH frames`
              : 'not checked'}
          </span>
          <button
            type="button"
            className={`frame-all-toggle${allVisible ? '' : ' hidden'}`}
            title={allVisible ? 'Hide all frames' : 'Show all frames'}
            aria-label={allVisible ? 'Hide all frames' : 'Show all frames'}
            onClick={toggleAll}
          >
            <EyeIcon hidden={!allVisible} />
            <span>All</span>
          </button>
        </span>
      </div>
      <div className="frame-list">
        {(() => {
          const base = analysis.frames.find((status) => status.jointId === null)
          if (!base) return null
          const frameHidden = hiddenFrameIds.includes(base.frame.id)
          return (
            <div
              key={base.frame.id}
              className={`frame-row baseline${frameHidden ? ' frame-hidden' : ''}`}
            >
              <div className="frame-select">
                <span className="frame-name"><FrameName label={base.label} /></span>
                <span className="frame-desc">Base frame</span>
                <span className="frame-state base">base</span>
              </div>
              {eyeButton(base.frame.id, base.label)}
            </div>
          )
        })()}
        {project.joints.length > 0 && (() => {
          const status = analysis.frame0
          const stateClass = !framesChecked ? 'pending' : status.valid ? 'valid' : 'invalid'
          const frameHidden = hiddenFrameIds.includes(DH_BASE_FRAME_ID)
          const selected = selectedId === DH_BASE_FRAME_ID
          return (
            <div
              className={`frame-row${selected ? ' selected' : ''}${frameHidden ? ' frame-hidden' : ''}`}
            >
              <button
                type="button"
                className="frame-select"
                aria-current={selected || undefined}
                onClick={() => selectFrame(DH_BASE_FRAME_ID)}
              >
                <span className="frame-name"><FrameName label={status.label} /></span>
                <span className="frame-desc">DH base on {jointLabel(1)} axis</span>
                <span className={`frame-state ${stateClass}`}>
                  {!framesChecked ? '·' : status.valid ? '✓' : '!'}
                </span>
              </button>
              {eyeButton(DH_BASE_FRAME_ID, status.label)}
            </div>
          )
        })()}
        {analysis.frames.map((status) => {
          const isBase = status.jointId === null
          if (isBase) return null
          const stateClass = !framesChecked
            ? 'pending'
            : !status.valid
              ? 'invalid'
              : 'valid'
          const state = (
            <span className={`frame-state ${stateClass}`}>
              {!framesChecked ? '·' : status.valid ? '✓' : '!'}
            </span>
          )
          const frameHidden = hiddenFrameIds.includes(status.frame.id)
          const selected = selectedId === status.frame.id
          return (
            <div
              key={status.frame.id}
              className={`frame-row${selected ? ' selected' : ''}${frameHidden ? ' frame-hidden' : ''}`}
            >
              <button
                type="button"
                className="frame-select"
                aria-current={selected || undefined}
                onClick={() => selectFrame(status.frame.id)}
              >
                <span className="frame-name"><FrameName label={status.label} /></span>
                <span className="frame-desc">Attached to {jointLabel(status.index)}</span>
                {state}
              </button>
              {eyeButton(status.frame.id, status.label)}
            </div>
          )
        })}
        {project.eePlaced && (
          <div
            className={`frame-row reference${hiddenFrameIds.includes('frame-ee-reference') ? ' frame-hidden' : ''}`}
          >
            <div className="frame-select">
              <span className="frame-name"><FrameName label="F_e" /></span>
              <span className="frame-desc" title="End-effector reference">Tool reference</span>
              <span className="frame-state tool">tool</span>
            </div>
            {eyeButton('frame-ee-reference', 'F_e')}
          </div>
        )}
      </div>
    </section>
  )
}
