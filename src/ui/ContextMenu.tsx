import { useEffect } from 'react'
import { useAppStore } from '../store'
import {
  baseHasChild,
  jointHasChildJoint,
  jointHasChildLink,
  linkHasChildJoint,
} from '../domain/sketch'

export function ContextMenu() {
  const menu = useAppStore((s) => s.contextMenu)
  const project = useAppStore((s) => s.project)
  const closeContextMenu = useAppStore((s) => s.closeContextMenu)
  const placeJointFromMenu = useAppStore((s) => s.placeJointFromMenu)
  const addLinkFromMenu = useAppStore((s) => s.addLinkFromMenu)
  const placeEndFromMenu = useAppStore((s) => s.placeEndFromMenu)

  useEffect(() => {
    if (!menu) return
    const onDown = (e: PointerEvent) => {
      const el = e.target as Element | null
      if (el && el.closest('.context-menu')) return
      closeContextMenu()
    }
    window.addEventListener('pointerdown', onDown)
    return () => window.removeEventListener('pointerdown', onDown)
  }, [menu, closeContextMenu])

  if (!menu) return null

  const t = menu.target
  const showJoints =
    (t.kind === 'base' && !baseHasChild(project)) ||
    (t.kind === 'link' && !linkHasChildJoint(project, t.sourceId)) ||
    (t.kind === 'rail' && !jointHasChildJoint(project, t.sourceId))
  const showLink =
    (t.kind === 'base' && !baseHasChild(project)) ||
    (t.kind === 'joint' && !jointHasChildLink(project, t.sourceId))
  const isLastRail =
    t.kind === 'rail' && t.parentIndex === project.joints.length - 1
  const showEnd =
    (t.kind === 'link' &&
      t.surface === 'end' &&
      !linkHasChildJoint(project, t.sourceId)) ||
    isLastRail

  let note: string
  if (t.kind === 'joint') note = 'This joint already has a link.'
  else if (t.kind === 'link') note = 'This link already has a joint.'
  else if (t.kind === 'rail') note = 'This axis end already has a joint.'
  else note = 'Base already has a connection.'

  return (
    <div
      className="context-menu"
      style={{ left: menu.x, top: menu.y }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="context-title">
        {t.label}
        {t.surface ? ` · ${t.surface}` : ''}
      </div>
      {showJoints && (
        <>
          <button
            type="button"
            className="context-item"
            onClick={() => placeJointFromMenu('revolute')}
          >
            Add revolute joint
          </button>
          <button
            type="button"
            className="context-item"
            onClick={() => placeJointFromMenu('prismatic')}
          >
            Add prismatic joint
          </button>
        </>
      )}
      {showLink && (
        <>
          {showJoints && <div className="context-sep" />}
          <button type="button" className="context-item" onClick={addLinkFromMenu}>
            Add link here
          </button>
        </>
      )}
      {showEnd && (
        <>
          <div className="context-sep" />
          <button type="button" className="context-item" onClick={placeEndFromMenu}>
            Place end effector here
          </button>
        </>
      )}
      {!showJoints && !showLink && <div className="context-note">{note}</div>}
    </div>
  )
}
