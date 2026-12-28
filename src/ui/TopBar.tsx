import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { useAppStore } from '../store'
import { PRESET_NAMES, type PresetName } from '../domain/sketch'
import { parseProject } from '../domain/projectParser'
import { ResetConfirm } from './ResetConfirm'

function BrandMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="11" cy="16" r="8.5" fill="#ff5a1f" />
      <circle cx="21" cy="16" r="8.5" fill="#d9f24b" />
      <path d="M11 16h10" stroke="#141814" strokeWidth="3.2" />
      <circle cx="11" cy="16" r="2.4" fill="#141814" />
      <circle cx="21" cy="16" r="2.4" fill="#141814" />
      <circle cx="16" cy="16" r="2.6" fill="#141814" />
    </svg>
  )
}

export function TopBar() {
  const project = useAppStore((s) => s.project)
  const loadPreset = useAppStore((s) => s.loadPreset)
  const setProject = useAppStore((s) => s.setProject)
  const resetWorkspace = useAppStore((s) => s.resetWorkspace)
  const activeTab = useAppStore((s) => s.activeTab)
  const setActiveTab = useAppStore((s) => s.setActiveTab)
  const layout = useAppStore((s) => s.layout)
  const setLayout = useAppStore((s) => s.setLayout)
  const fileRef = useRef<HTMLInputElement>(null)
  const [projectMenu, setProjectMenu] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)

  useEffect(() => {
    if (!projectMenu) return
    const onDown = (e: PointerEvent) => {
      const el = e.target as Element | null
      if (el && el.closest('.project-menu-wrap')) return
      setProjectMenu(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProjectMenu(false)
    }
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [projectMenu])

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
    <header className="topbar">
      <div className="brand">
        <BrandMark />
        <span className="brand-name">junto</span>
      </div>

      <nav className="tabs" role="tablist" aria-label="Workspace">
        <button
          id="tab-builder"
          className={`tab ${activeTab === 'builder' ? 'active' : ''}`}
          type="button"
          role="tab"
          aria-selected={activeTab === 'builder'}
          aria-controls="workspace-view"
          onClick={() => setActiveTab('builder')}
        >
          Robot Builder
        </button>
        <button
          id="tab-frames"
          className={`tab ${activeTab === 'frames' ? 'active' : ''}`}
          type="button"
          role="tab"
          aria-selected={activeTab === 'frames'}
          aria-controls="workspace-view"
          onClick={() => setActiveTab('frames')}
        >
          Frames Lab
        </button>
      </nav>

      <div className="topbar-tools">
        <label className="preset-select">
          <span className="sr-only">Load preset</span>
          <select
            value=""
            aria-label="Load preset"
            onChange={(e) => {
              const name = e.target.value as PresetName | ''
              if (name) loadPreset(name)
            }}
          >
            <option value="">Preset…</option>
            {PRESET_NAMES.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <div className="project-menu-wrap">
          <button
            className="ghost-btn"
            type="button"
            title="Project actions"
            aria-haspopup="menu"
            aria-expanded={projectMenu}
            aria-label="Project actions"
            onClick={() => setProjectMenu((open) => !open)}
          >
            ⋯
          </button>
          {projectMenu && (
            <div className="project-menu" role="menu">
              <button type="button" className="menu-item" role="menuitem" onClick={doExport}>
                Export JSON
              </button>
              <button
                type="button"
                className="menu-item"
                role="menuitem"
                onClick={() => fileRef.current?.click()}
              >
                Import JSON
              </button>
              <div className="menu-sep" />
              <span className="menu-label">Workspace layout</span>
              <button
                type="button"
                className="menu-item"
                role="menuitemradio"
                aria-checked={layout === 'chain'}
                onClick={() => {
                  setLayout('chain')
                  setProjectMenu(false)
                }}
              >
                Chain layout
                <span className="menu-check">{layout === 'chain' ? '✓' : ''}</span>
              </button>
              <button
                type="button"
                className="menu-item"
                role="menuitemradio"
                aria-checked={layout === 'canvas'}
                onClick={() => {
                  setLayout('canvas')
                  setProjectMenu(false)
                }}
              >
                Canvas layout
                <span className="menu-check">{layout === 'canvas' ? '✓' : ''}</span>
              </button>
              <div className="menu-sep" />
              <button
                type="button"
                className="menu-item danger"
                role="menuitem"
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
