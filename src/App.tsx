import { useEffect } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { useAppStore } from './store'
import { JuntoScene } from './scene/JuntoScene'
import { CameraRig, SnapshotBridge } from './scene/CameraRig'
import { TopBar } from './ui/TopBar'
import { ContextMenu } from './ui/ContextMenu'
import { ViewOptions } from './ui/ViewOptions'
import { DhPanel } from './ui/DhPanel'
import { AxisLegend } from './ui/AxisLegend'
import { CanvasSpine } from './ui/CanvasSpine'
import { CanvasTray } from './ui/CanvasTray'
import { CanvasFrameSpine, CanvasFrameEditor } from './ui/CanvasFrames'

function isTypingTarget(el: HTMLElement | null): boolean {
  if (!el) return false
  if (el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable) return true
  return (
    el.tagName === 'INPUT' &&
    !['range', 'checkbox', 'radio', 'button'].includes((el as HTMLInputElement).type)
  )
}

function useKeyboardShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = useAppStore.getState()
      if (e.key === 'Escape') {
        s.closeContextMenu()
        return
      }
      if (e.key === 'Home' && !isTypingTarget(document.activeElement as HTMLElement | null)) {
        e.preventDefault()
        s.setView('iso')
        return
      }
      if (e.key !== 'Delete' && e.key !== 'Backspace') return
      if (isTypingTarget(document.activeElement as HTMLElement | null)) return
      if (!s.selection) return
      if (s.selection.kind === 'frame') return
      e.preventDefault()
      if (s.selection.kind === 'joint') s.removeJoint(s.selection.id)
      else if (s.selection.kind === 'link') s.removeLink(s.selection.id)
      else s.removeEndEffector()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}

export default function App() {
  useKeyboardShortcuts()
  const activeTab = useAppStore((s) => s.activeTab)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      useAppStore.getState().setView('iso')
    }, 150)
    return () => window.clearTimeout(timer)
  }, [activeTab])

  return (
    <div className={`app app-canvas app-${activeTab}`}>
      <TopBar />

      <main
        id="workspace-view"
        className="viewport"
        role="tabpanel"
        aria-labelledby={activeTab === 'builder' ? 'tab-builder' : 'tab-frames'}
      >
        <Canvas
          style={{ position: 'absolute', inset: 0 }}
          gl={{ preserveDrawingBuffer: true, antialias: true, alpha: true }}
          camera={{ position: [1.6, 1.3, 2.05], fov: 42 }}
          onCreated={({ gl }) => {
            gl.domElement.addEventListener('contextmenu', (e) => e.preventDefault())
          }}
          onPointerMissed={() => {
            const s = useAppStore.getState()
            if (s.activeTab === 'frames') s.selectFrame(null)
            else s.selectJoint(null)
          }}
        >
          <ambientLight intensity={0.9} />
          <directionalLight position={[4, 7, 5]} intensity={1.9} />
          <directionalLight position={[-3, 2, -4]} intensity={0.55} />
          <JuntoScene />
          <CameraRig />
          <SnapshotBridge />
          <OrbitControls makeDefault enableDamping={false} target={[0, 0.28, 0]} />
        </Canvas>
        <ViewOptions />

        {activeTab === 'builder' ? (
          <>
            <CanvasSpine />
            <CanvasTray />
            <div className="canvas-hint">
              <span>
                <b>Drag</b> to orbit
              </span>
              <i className="hint-slash" />
              <span>
                <b>Right-click</b> a face to attach
              </span>
            </div>
          </>
        ) : (
          <>
            <CanvasFrameSpine />
            <div className="canvas-sheet">
              <div className="sheet-table">
                <DhPanel />
              </div>
              <div className="sheet-edit">
                <CanvasFrameEditor />
              </div>
            </div>
            <AxisLegend />
          </>
        )}

        <ContextMenu />
      </main>
    </div>
  )
}
