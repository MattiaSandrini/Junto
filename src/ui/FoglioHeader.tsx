import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { useAppStore } from '../store'
import { PRESET_NAMES } from '../domain/sketch'
import type { ViewName } from '../store'
import { parseProject } from '../domain/projectParser'
import { ResetConfirm } from './ResetConfirm'

const VIEWS: { id: ViewName; label: string }[] = [
  { id: 'iso', label: 'Isometric' },
  { id: 'top', label: 'Top' },
  { id: 'bottom', label: 'Bottom' },
  { id: 'front', label: 'Front' },
  { id: 'back', label: 'Back' },
  { id: 'right', label: 'Right' },
  { id: 'left', label: 'Left' },
]

function BrandMark() {
  return (
    <svg viewBox="0 0 26 26" aria-hidden="true">
      <circle cx="9" cy="13" r="7.2" fill="none" stroke="#18232d" strokeWidth="1.6" />
      <circle cx="17" cy="13" r="7.2" fill="none" stroke="#bd3a27" strokeWidth="1.6" />
      <circle cx="13" cy="13" r="1.8" fill="#18232d" />
    </svg>
  )
}

export function FoglioHeader() {
  const project = useAppStore((s) => s.project)
  const presetName = useAppStore((s) => s.presetName)
  const loadPreset = useAppStore((s) => s.loadPreset)
  const setProject = useAppStore((s) => s.setProject)
  const resetWorkspace = useAppStore((s) => s.resetWorkspace)
  const activeTab = useAppStore((s) => s.activeTab)
  const setActiveTab = useAppStore((s) => s.setActiveTab)
  const requestSnapshot = useAppStore((s) => s.requestSnapshot)
  const setView = useAppStore((s) => s.setView)
  const requestTour = useAppStore((s) => s.requestTour)
  const fileRef = useRef<HTMLInputElement>(null)
  const [projectMenu, setProjectMenu] = useState(false)
  const [viewMenu, setViewMenu] = useState(false)
  const [snapMenu, setSnapMenu] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)

  useEffect(() => {
    if (!projectMenu && !viewMenu && !snapMenu) return
    const onDown = (e: PointerEvent) => {
      const el = e.target as Element | null
      if (el && el.closest('.fg-menu-wrap')) return
      setProjectMenu(false)
      setViewMenu(false)
      setSnapMenu(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setProjectMenu(false)
        setViewMenu(false)
        setSnapMenu(false)
      }
    }
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [projectMenu, viewMenu, snapMenu])

  const doExport = () => {
    const blob = new Blob([JSON.stringify(project, null, 2) + '\n'], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'junto-project.json'
    a.click()
    URL.revokeObjectURL(url)
    setProjectMenu(false)
  }

  const onImport = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    file.text().then((text) => {
      try {
        setProject(parseProject(text))
        setProjectMenu(false)
      } catch (err) {
        window.alert(err instanceof Error ? err.message : 'Could not import the project.')
      }
    })
  }

  return (
    <header className="fg-hd">
      <div className="fg-brand">
        <BrandMark />
        <span>Junto</span>
      </div>

      <div className="fg-spacer" />

      <nav className="fg-seg" role="tablist" aria-label="Workspace">
        <button
          id="tab-builder"
          type="button"
          role="tab"
          aria-selected={activeTab === 'builder'}
          aria-controls="workspace-view"
          className={activeTab === 'builder' ? 'on' : ''}
          onClick={() => setActiveTab('builder')}
        >
          Builder
        </button>
        <button
          id="tab-frames"
          type="button"
          role="tab"
          aria-selected={activeTab === 'frames'}
          aria-controls="workspace-view"
          className={activeTab === 'frames' ? 'on' : ''}
          onClick={() => setActiveTab('frames')}
        >
          Frames
        </button>
      </nav>

      <div className="fg-spacer" />

      <div className="fg-menu-wrap">
        <button
          className="fg-ghost"
          type="button"
          title="Camera views"
          aria-haspopup="menu"
          aria-expanded={viewMenu}
          onClick={() => {
            setViewMenu((open) => !open)
            setProjectMenu(false)
            setSnapMenu(false)
          }}
        >
          View
        </button>
        {viewMenu && (
          <div className="fg-menu fg-menu-view" role="menu">
            {VIEWS.map((v) => (
              <button
                key={v.id}
                type="button"
                role="menuitem"
                onClick={() => {
                  setView(v.id)
                  setViewMenu(false)
                }}
              >
                {v.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="fg-menu-wrap">
        <button
          className="fg-ghost"
          type="button"
          title="Capture the view as JPEG"
          aria-haspopup="menu"
          aria-expanded={snapMenu}
          onClick={() => {
            setSnapMenu((open) => !open)
            setProjectMenu(false)
            setViewMenu(false)
          }}
        >
          Snapshot
        </button>
        {snapMenu && (
          <div className="fg-menu fg-menu-snap" role="menu">
            <div className="fg-menu-lbl">Frames</div>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                requestSnapshot('all')
                setSnapMenu(false)
              }}
            >
              All
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                requestSnapshot('ends')
                setSnapMenu(false)
              }}
            >
              Base and End Effector
            </button>
          </div>
        )}
      </div>

      <div className="fg-menu-wrap">
        <button
          className="fg-ghost icon"
          type="button"
          title="Project actions"
          aria-label="Project actions"
          aria-haspopup="menu"
          aria-expanded={projectMenu}
          onClick={() => {
            setProjectMenu((open) => !open)
            setViewMenu(false)
            setSnapMenu(false)
          }}
        >
          ⋯
        </button>
        {projectMenu && (
          <div className="fg-menu" role="menu">
            <div className="fg-menu-lbl">Preset</div>
            {PRESET_NAMES.map((n) => (
              <button
                key={n}
                type="button"
                role="menuitemradio"
                aria-checked={presetName === n}
                className={presetName === n ? 'on' : ''}
                onClick={() => {
                  loadPreset(n)
                  setProjectMenu(false)
                }}
              >
                {n}
              </button>
            ))}
            <div className="sep" />
            <div className="fg-menu-lbl">Robot configuration</div>
            <button type="button" role="menuitem" onClick={doExport}>
              Export
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => fileRef.current?.click()}
            >
              Import
            </button>
            <div className="sep" />
            <div className="fg-menu-lbl">Help</div>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                requestTour()
                setProjectMenu(false)
              }}
            >
              Tour
            </button>
            <div className="sep" />
            <button
              type="button"
              role="menuitem"
              className="danger"
              onClick={() => {
                setProjectMenu(false)
                setConfirmReset(true)
              }}
            >
              Reset workspace
            </button>
          </div>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          onChange={onImport}
          hidden
        />
      </div>

      {confirmReset && (
        <ResetConfirm
          onCancel={() => setConfirmReset(false)}
          onConfirm={() => {
            resetWorkspace()
            setConfirmReset(false)
          }}
        />
      )}
    </header>
  )
}
