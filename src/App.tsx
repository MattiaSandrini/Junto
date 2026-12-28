import { useMemo, useRef, useState, type ChangeEvent } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { useAppStore, usePreviewProject } from './store'
import { JuntoScene } from './scene/JuntoScene'
import { sketchFK, PRESET_NAMES, parseProject, type PresetName } from './domain/sketch'
import type { DHConvention } from './domain/dh'
import type { Vec3 } from './domain/math'

function fmt(value: number, digits = 3): string {
  if (!Number.isFinite(value)) return '0'
  const r = Number(value.toFixed(digits))
  return String(r)
}

function NumInput({
  value,
  onChange,
  step = 0.05,
}: {
  value: number
  onChange: (value: number) => void
  step?: number
}) {
  const [text, setText] = useState(fmt(value))
  const lastProp = useRef(value)
  if (lastProp.current !== value) {
    lastProp.current = value
    setText(fmt(value))
  }
  return (
    <input
      className="num"
      type="number"
      step={step}
      value={text}
      onChange={(e) => {
        const t = e.target.value
        setText(t)
        const n = Number(t)
        if (t.trim() !== '' && Number.isFinite(n)) onChange(n)
      }}
    />
  )
}

function Vec3Fields({
  value,
  onChange,
}: {
  value: Vec3
  onChange: (v: Vec3) => void
}) {
  const set = (i: 0 | 1 | 2, n: number) => {
    const next: Vec3 = [value[0], value[1], value[2]]
    next[i] = n
    onChange(next)
  }
  return (
    <div className="vec3">
      {(['X', 'Y', 'Z'] as const).map((label, i) => (
        <label key={label} className="field">
          <span>{label}</span>
          <NumInput value={value[i]} onChange={(n) => set(i as 0 | 1 | 2, n)} />
        </label>
      ))}
    </div>
  )
}

function TopBar() {
  const project = useAppStore((s) => s.project)
  const loadPreset = useAppStore((s) => s.loadPreset)
  const setConvention = useAppStore((s) => s.setConvention)
  const setProject = useAppStore((s) => s.setProject)
  const fileRef = useRef<HTMLInputElement>(null)
  const [presetKey, setPresetKey] = useState('')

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
  }

  const onImport = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    file.text().then((text) => {
      try {
        setProject(parseProject(text))
      } catch (err) {
        window.alert(err instanceof Error ? err.message : 'Could not import the project.')
      }
    })
  }

  return (
    <header className="topbar">
      <div className="brand">
        <span className="brand-name">Junto</span>
        <span className="brand-sub">Denavit–Hartenberg lab</span>
      </div>

      <nav className="tabs">
        <button className="tab active" type="button">
          Robot Builder
        </button>
        <button className="tab" type="button" disabled title="Coming in the next milestone">
          Frames Lab <span className="soon">soon</span>
        </button>
      </nav>

      <div className="topbar-tools">
        <label className="select">
          <span>Preset</span>
          <select
            value={presetKey}
            onChange={(e) => {
              const name = e.target.value as PresetName | ''
              setPresetKey('')
              if (name) loadPreset(name)
            }}
          >
            <option value="">Load…</option>
            {PRESET_NAMES.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <label className="select">
          <span>DH</span>
          <select
            value={project.convention}
            onChange={(e) => setConvention(e.target.value as DHConvention)}
          >
            <option value="standard">Standard</option>
            <option value="craig">Craig (modified)</option>
          </select>
        </label>
        <button className="btn" type="button" onClick={doExport}>
          Export
        </button>
        <button className="btn" type="button" onClick={() => fileRef.current?.click()}>
          Import
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          onChange={onImport}
          hidden
        />
      </div>
    </header>
  )
}

function ChainPanel() {
  const project = useAppStore((s) => s.project)
  const selectedJointId = useAppStore((s) => s.selectedJointId)
  const draft = useAppStore((s) => s.draft)
  const selectJoint = useAppStore((s) => s.selectJoint)
  const beginAdd = useAppStore((s) => s.beginAdd)
  const removeJoint = useAppStore((s) => s.removeJoint)

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Chain</h2>
        <span className="muted">{project.joints.length} joints</span>
      </div>
      <ul className="chain-list">
        {project.joints.map((joint, index) => (
          <li key={joint.id}>
            <button
              type="button"
              className={`chain-row${joint.id === selectedJointId ? ' selected' : ''}${
                draft && draft.parentIndex === index ? ' parent-hint' : ''
              }`}
              onClick={() => selectJoint(joint.id)}
            >
              <span className={`badge ${joint.type}`}>{joint.type === 'revolute' ? 'R' : 'P'}</span>
              <span className="chain-name">J{index + 1}</span>
              <span className="muted">{joint.type}</span>
              <span
                role="button"
                tabIndex={-1}
                className="remove"
                title="Remove joint"
                onClick={(e) => {
                  e.stopPropagation()
                  removeJoint(joint.id)
                }}
              >
                ×
              </span>
            </button>
          </li>
        ))}
        {project.joints.length === 0 && (
          <li className="empty">No joints yet. Add one below.</li>
        )}
      </ul>
      <div className="row gap">
        <button className="btn accent" type="button" onClick={() => beginAdd('revolute')}>
          + Revolute
        </button>
        <button className="btn accent2" type="button" onClick={() => beginAdd('prismatic')}>
          + Prismatic
        </button>
      </div>
    </section>
  )
}

function AddJointPanel() {
  const draft = useAppStore((s) => s.draft)
  const project = useAppStore((s) => s.project)
  const updateDraft = useAppStore((s) => s.updateDraft)
  const confirmDraft = useAppStore((s) => s.confirmDraft)
  const cancelDraft = useAppStore((s) => s.cancelDraft)

  if (!draft) return null
  const isBase = draft.parentIndex === -1
  const newIndex = draft.parentIndex + 2
  const appended = draft.parentIndex >= project.joints.length - 1

  return (
    <section className="panel draft-panel">
      <div className="panel-head">
        <h2>New {draft.type} joint</h2>
        <span className="muted">→ J{newIndex}</span>
      </div>

      <div className="subhead">Attach to</div>
      <select
        className="full"
        value={draft.parentIndex}
        onChange={(e) => updateDraft({ parentIndex: Number(e.target.value) })}
      >
        <option value={-1}>Base (world frame)</option>
        {project.joints.map((joint, index) => (
          <option key={joint.id} value={index}>
            J{index + 1} · {joint.type}
          </option>
        ))}
      </select>

      <div className="subhead">Offset ({isBase ? 'base frame' : 'parent frame'})</div>
      <Vec3Fields value={draft.offset} onChange={(offset) => updateDraft({ offset })} />

      <div className="subhead">Axis ({isBase ? 'base frame' : 'parent frame'})</div>
      <Vec3Fields value={draft.axis} onChange={(axis) => updateDraft({ axis })} />
      <div className="row gap wrap mt">
        <button className="btn small" type="button" onClick={() => updateDraft({ axis: [0, 0, 1] })}>
          Axis Z
        </button>
        <button className="btn small" type="button" onClick={() => updateDraft({ axis: [1, 0, 0] })}>
          Axis X
        </button>
        <button className="btn small" type="button" onClick={() => updateDraft({ axis: [0, 1, 0] })}>
          Axis Y
        </button>
        <button
          className="btn small"
          type="button"
          onClick={() => updateDraft({ axis: [-draft.axis[0], -draft.axis[1], -draft.axis[2]] })}
        >
          Flip
        </button>
      </div>

      <p className="hint">
        {isBase && project.joints.length === 0
          ? 'This will be the first joint, attached to the base frame.'
          : isBase
            ? 'Inserted at the start of the chain, before J1: all existing joints become its children.'
            : appended
              ? `Appended to the end of the chain as J${newIndex}.`
              : `Inserted after J${draft.parentIndex + 1}. Downstream joints stay attached and move with the new joint.`}{' '}
        The green preview shows the result before you confirm.
      </p>

      <div className="row gap mt">
        <button className="btn accent" type="button" onClick={confirmDraft}>
          Add joint
        </button>
        <button className="btn" type="button" onClick={cancelDraft}>
          Cancel
        </button>
      </div>
    </section>
  )
}

function Inspector() {
  const project = useAppStore((s) => s.project)
  const selectedJointId = useAppStore((s) => s.selectedJointId)
  const updateJoint = useAppStore((s) => s.updateJoint)
  const updateToolOffset = useAppStore((s) => s.updateToolOffset)

  const index = project.joints.findIndex((j) => j.id === selectedJointId)
  const joint = index >= 0 ? project.joints[index] : null

  return (
    <>
      <section className="panel">
        <div className="panel-head">
          <h2>{joint ? `J${index + 1} · ${joint.type}` : 'Joint'}</h2>
        </div>
        {joint ? (
          <>
            <div className="subhead">Offset (parent frame)</div>
            <Vec3Fields
              value={joint.offset}
              onChange={(offset) => updateJoint(joint.id, { offset })}
            />
            <div className="subhead">Axis (parent frame)</div>
            <Vec3Fields
              value={joint.axis}
              onChange={(axis) => updateJoint(joint.id, { axis })}
            />
            <div className="row gap wrap">
              <button
                className="btn small"
                type="button"
                onClick={() => updateJoint(joint.id, { axis: [0, 0, 1] })}
              >
                Axis Z
              </button>
              <button
                className="btn small"
                type="button"
                onClick={() => updateJoint(joint.id, { axis: [1, 0, 0] })}
              >
                Axis X
              </button>
              <button
                className="btn small"
                type="button"
                onClick={() => updateJoint(joint.id, { axis: [0, 1, 0] })}
              >
                Axis Y
              </button>
              <button
                className="btn small"
                type="button"
                onClick={() =>
                  updateJoint(joint.id, {
                    axis: [-joint.axis[0], -joint.axis[1], -joint.axis[2]],
                  })
                }
              >
                Flip
              </button>
            </div>
            <div className="row gap wrap mt">
              <button
                className="btn small"
                type="button"
                onClick={() => updateJoint(joint.id, { type: joint.type === 'revolute' ? 'prismatic' : 'revolute' })}
              >
                Switch to {joint.type === 'revolute' ? 'prismatic' : 'revolute'}
              </button>
            </div>
          </>
        ) : (
          <p className="muted">Select a joint in the chain to edit it.</p>
        )}
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>End effector</h2>
        </div>
        <div className="subhead">Tool offset (last joint frame)</div>
        <Vec3Fields value={project.tool.offset} onChange={updateToolOffset} />
      </section>
    </>
  )
}

function ConfigPanel() {
  const project = useAppStore((s) => s.project)
  const q = useAppStore((s) => s.q)
  const setQ = useAppStore((s) => s.setQ)
  const resetQ = useAppStore((s) => s.resetQ)

  const preview = usePreviewProject()
  const ee = useMemo(() => sketchFK(preview.project, q).eeOrigin, [preview.project, q])

  return (
    <section className="panel config">
      <div className="panel-head">
        <h2>Configuration</h2>
        <button className="btn small" type="button" onClick={resetQ}>
          Reset
        </button>
      </div>
      {project.joints.length === 0 && (
        <p className="muted">Add a joint to drive the chain.</p>
      )}
      {project.joints.map((joint, i) => {
        const value = q[joint.id] ?? 0
        const isRevolute = joint.type === 'revolute'
        return (
          <div className="slider-row" key={joint.id}>
            <div className="slider-label">
              <span>
                J{i + 1} <span className="muted">({isRevolute ? 'θ' : 'd'})</span>
              </span>
              <span className="mono">
                {isRevolute ? `${fmt((value * 180) / Math.PI, 1)}°` : fmt(value, 2)}
              </span>
            </div>
            {isRevolute ? (
              <input
                type="range"
                min={-180}
                max={180}
                step={1}
                value={(value * 180) / Math.PI}
                onChange={(e) => setQ(joint.id, (Number(e.target.value) * Math.PI) / 180)}
              />
            ) : (
              <input
                type="range"
                min={-0.6}
                max={0.6}
                step={0.01}
                value={value}
                onChange={(e) => setQ(joint.id, Number(e.target.value))}
              />
            )}
          </div>
        )
      })}
      <div className="ee-readout">
        <div className="subhead">End effector (sketch FK)</div>
        <div className="mono coords">
          x {fmt(ee[0])} · y {fmt(ee[1])} · z {fmt(ee[2])}
        </div>
      </div>
    </section>
  )
}

export default function App() {
  const draft = useAppStore((s) => s.draft)
  return (
    <div className="app">
      <TopBar />
      <div className="workspace">
        <aside className="sidebar">
          <ChainPanel />
          {draft ? <AddJointPanel /> : <Inspector />}
        </aside>
        <main className="viewport">
          <Canvas camera={{ position: [1.6, 1.3, 2.05], fov: 42 }}>
            <color attach="background" args={['#101216']} />
            <ambientLight intensity={0.55} />
            <directionalLight position={[4, 7, 3]} intensity={1.5} />
            <directionalLight position={[-3, 2, -4]} intensity={0.45} />
            <JuntoScene />
            <OrbitControls makeDefault target={[0, 0.28, 0]} />
          </Canvas>
        </main>
        <aside className="rightbar">
          <ConfigPanel />
        </aside>
      </div>
    </div>
  )
}
