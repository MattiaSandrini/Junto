import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useAppStore } from '../store'
import { canAttachJoint, canAttachLink, canPlaceEndEffector } from '../domain/sketch'

export function ContextMenu() {
  const menu = useAppStore((s) => s.contextMenu)
  const project = useAppStore((s) => s.project)
  const closeContextMenu = useAppStore((s) => s.closeContextMenu)
  const placeJointFromMenu = useAppStore((s) => s.placeJointFromMenu)
  const addLinkFromMenu = useAppStore((s) => s.addLinkFromMenu)
  const placeEndFromMenu = useAppStore((s) => s.placeEndFromMenu)
  const menuRef = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState({ left: 0, top: 0 })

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

  // Keep the menu inside the viewport and move keyboard focus into it.
  useLayoutEffect(() => {
    if (!menu) return
    const el = menuRef.current
    if (!el) return
    const pad = 8
    setPos({
      left: Math.max(pad, Math.min(menu.x, window.innerWidth - el.offsetWidth - pad)),
      top: Math.max(pad, Math.min(menu.y, window.innerHeight - el.offsetHeight - pad)),
    })
    el.querySelector<HTMLButtonElement>('.context-item')?.focus({ preventScroll: true })
  }, [menu])

  if (!menu) return null

  const t = menu.target
  const showJoints = canAttachJoint(project, t)
  const showLink = canAttachLink(project, t)
  const showEnd = canPlaceEndEffector(project, t)

  let note: string
  if (t.kind === 'joint') note = 'This joint already has a link.'
  else if (t.kind === 'link') note = 'This link already has a joint.'
  else if (t.kind === 'rail') note = 'This axis end already has a joint.'
  else note = 'Base already has a connection.'

  return (
    <div
      ref={menuRef}
      className="context-menu"
      role="menu"
      aria-label="Canvas actions"
      style={{ left: pos.left, top: pos.top }}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
        const items = [...(menuRef.current?.querySelectorAll<HTMLButtonElement>('.context-item') ?? [])]
        if (items.length === 0) return
        e.preventDefault()
        const current = items.indexOf(document.activeElement as HTMLButtonElement)
        const next =
          e.key === 'ArrowDown'
            ? (current + 1) % items.length
            : (current - 1 + items.length) % items.length
        items[next]?.focus()
      }}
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
            role="menuitem"
            onClick={() => placeJointFromMenu('revolute')}
          >
            Add revolute joint
          </button>
          <button
            type="button"
            className="context-item"
            role="menuitem"
            onClick={() => placeJointFromMenu('prismatic')}
          >
            Add prismatic joint
          </button>
        </>
      )}
      {showLink && (
        <>
          {showJoints && <div className="context-sep" />}
          <button type="button" className="context-item" role="menuitem" onClick={addLinkFromMenu}>
            Add link here
          </button>
        </>
      )}
      {showEnd && (
        <>
          <div className="context-sep" />
          <button type="button" className="context-item" role="menuitem" onClick={placeEndFromMenu}>
            Place end effector here
          </button>
        </>
      )}
      {!showJoints && !showLink && <div className="context-note">{note}</div>}
    </div>
  )
}
