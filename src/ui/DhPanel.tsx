import { useMemo } from 'react'
import { useAppStore } from '../store'
import { analyseFrames, orderedFrames } from '../domain/frames'
import { fmt } from './format'
import { linkLabel, subscript } from '../domain/labels'

const DEG = 180 / Math.PI
const EPS = 1e-4

/** Fixed distance: zero when null, otherwise numeric metres. */
function fixedDistance(value: number): string {
  return Math.abs(value) < EPS ? '0' : fmt(value, 3)
}

/** Fixed angle in degrees. */
function fixedAngle(rad: number): string {
  return Math.abs(rad) < EPS ? '0' : `${fmt(rad * DEG, 1)}°`
}

export function DhPanel() {
  const project = useAppStore((s) => s.project)
  const q = useAppStore((s) => s.q)
  const selection = useAppStore((s) => s.selection)
  const framesChecked = useAppStore((s) => s.framesChecked)
  const checkFrames = useAppStore((s) => s.checkFrames)
  const selectFrame = useAppStore((s) => s.selectFrame)
  const showFrameSolution = useAppStore((s) => s.showFrameSolution)

  const analysis = useMemo(() => analyseFrames(project, q), [project, q])
  const frames = useMemo(() => orderedFrames(project), [project])
  const selectedId = selection?.kind === 'frame' ? selection.id : null
  const exact =
    analysis.invalidCount === 0 &&
    analysis.cumulativeResidualNorm < 1e-6 &&
    analysis.cumulativeResidualAngle < 1e-6
  const totalFrames = analysis.validCount + analysis.invalidCount

  return (
    <aside className="fg-col-r fg-dh" aria-label="Denavit-Hartenberg table">
      <div className="fg-dh-title">
        <h2>DH table</h2>
      </div>

      {!framesChecked ? (
        <div className="fg-dh-empty">
          <p>
            Place the frames in the viewport, then run a DH check to validate them and build the
            table.
          </p>
          <button
            className="fg-primary"
            type="button"
            disabled={analysis.table.length === 0}
            onClick={checkFrames}
          >
            DH check
          </button>
        </div>
      ) : analysis.table.length === 0 ? (
        <div className="fg-dh-empty">
          <p>Add joints in the Builder, then return here to frame them.</p>
        </div>
      ) : (
        <>
          <table className="fg-dh-table">
            <thead>
              <tr>
                <th>i</th>
                <th>θ</th>
                <th>d</th>
                <th>a</th>
                <th>α</th>
              </tr>
            </thead>
            <tbody>
              {analysis.table.map((row) => {
                const frameId = frames[row.index]?.id
                const selected = frameId !== undefined && frameId === selectedId
                const off = row.residualNorm > 1e-3 || row.residualAngle > 1e-3
                const joint = project.joints[row.index - 1]
                const isRevolute = joint?.type === 'revolute'
                const isPrismatic = joint?.type === 'prismatic'
                const previousJoint = project.joints[row.index - 2]
                const candidateLinks = project.links
                  .map((link, idx) => ({ link, idx }))
                  .filter(({ link }) => link.length > EPS)
                const linkFor = (value: number) => {
                  if (Math.abs(value) < EPS) return null
                  const matches = candidateLinks.filter(
                    ({ link }) => Math.abs(Math.abs(value) - link.length) <= 2e-3,
                  )
                  if (matches.length === 0) return null
                  const preferred =
                    matches.find(({ link }) => link.parentJointId === previousJoint?.id) ??
                    matches.find(({ link }) => link.parentJointId === joint?.id) ??
                    matches.find(({ link }) => link.parentJointId === null) ??
                    matches[0]
                  return preferred
                }
                const pairSymbol = (value: number): string | null => {
                  if (Math.abs(value) < EPS) return null
                  if (!previousJoint || !joint) return null
                  const firsts = candidateLinks.filter(
                    ({ link }) => link.parentJointId === previousJoint.id,
                  )
                  const seconds = candidateLinks.filter(
                    ({ link }) => link.parentJointId === joint.id,
                  )
                  for (const first of firsts) {
                    for (const second of seconds) {
                      if (first.idx === second.idx) continue
                      const sum = first.link.length + second.link.length
                      if (Math.abs(Math.abs(value) - sum) <= 2e-3) {
                        return `${linkLabel(first.idx + 1)} + ${linkLabel(second.idx + 1)}`
                      }
                    }
                  }
                  return null
                }
                const aLink = linkFor(row.params.a)
                const dLink = isPrismatic ? null : linkFor(row.params.d)
                const dPair = !dLink && !isPrismatic ? pairSymbol(row.params.d) : null
                const aSymbol = aLink ? linkLabel(aLink.idx + 1) : null
                const dSymbol = dLink ? linkLabel(dLink.idx + 1) : dPair
                const aIsLink = aSymbol !== null
                const dIsLink = dSymbol !== null
                const select = () => {
                  if (frameId) selectFrame(frameId)
                }
                return (
                  <tr
                    key={row.index}
                    className={`${selected ? 'sel ' : ''}${off ? 'off' : ''}`.trim()}
                    tabIndex={0}
                    title={
                      off
                        ? `Non-DH residual: ${fmt(row.residualNorm, 4)} m · ${fmt(row.residualAngle * DEG, 2)}°`
                        : undefined
                    }
                    onClick={select}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        select()
                      }
                    }}
                  >
                    <td>
                      {row.index - 1}–{row.index}
                    </td>
                    <td className={isRevolute ? 'var' : undefined}>
                      {isRevolute ? `θ${subscript(row.index)}` : fixedAngle(row.params.theta)}
                    </td>
                    <td className={isPrismatic ? 'var' : dIsLink ? 'sym' : undefined}>
                      {isPrismatic
                        ? `d${subscript(row.index)}`
                        : dIsLink
                          ? dSymbol
                          : fixedDistance(row.params.d)}
                    </td>
                    <td className={aIsLink ? 'sym' : undefined}>
                      {aIsLink
                        ? aSymbol
                        : Math.abs(row.params.a) < EPS
                          ? '0'
                          : `a${subscript(row.index)}`}
                    </td>
                    <td>{fixedAngle(row.params.alpha)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>

          <div className="fg-dh-foot">
            <span
              className={`fg-pill ${exact ? 'ok' : 'err'}`}
              role="status"
              title={
                exact
                  ? undefined
                  : `Non-DH residual: ${fmt(analysis.cumulativeResidualNorm, 4)} m · ${fmt(analysis.cumulativeResidualAngle * DEG, 2)}°`
              }
            >
              <i />
              DH check · {analysis.validCount} of {totalFrames} frames valid
            </span>
          </div>

          <div className="fg-dh-actions">
            <button
              className="fg-link-btn"
              type="button"
              onClick={showFrameSolution}
              title="Place all frames on the canonical DH solution"
            >
              Show solution
            </button>
          </div>
        </>
      )}
    </aside>
  )
}
