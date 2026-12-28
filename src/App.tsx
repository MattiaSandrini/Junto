import { useEffect } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { useAppStore } from './store'
import { JuntoScene } from './scene/JuntoScene'
import { CameraRig, SnapshotBridge } from './scene/CameraRig'
import { ViewCube } from './scene/ViewCube'
import { TopBar } from './ui/TopBar'
import { DriveHud } from './ui/DriveHud'
import { StructureHud } from './ui/StructureHud'
import { Inspector } from './ui/Inspector'
import { ContextMenu } from './ui/ContextMenu'
import { ViewOptions } from './ui/ViewOptions'
import { FramesHud } from './ui/FramesHud'
import { DhPanel } from './ui/DhPanel'
import { FrameEditor } from './ui/FrameEditor'
import { AxisLegend } from './ui/AxisLegend'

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

  return (
    <div className="app">
      <TopBar />
      <div className="workspace">
        <main
          id="workspace-view"
          className="viewport"
          role="tabpanel"
          aria-labelledby={activeTab === 'builder' ? 'tab-builder' : 'tab-frames'}
        >
          <Canvas
            gl={{ preserveDrawingBuffer: true, antialias: true }}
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
            <color attach="background" args={['#101216']} />
            <ambientLight intensity={0.55} />
            <directionalLight position={[4, 7, 3]} intensity={1.5} />
            <directionalLight position={[-3, 2, -4]} intensity={0.45} />
            <JuntoScene />
            <CameraRig />
            <SnapshotBridge />
            <ViewCube />
            <OrbitControls makeDefault enableDamping={false} target={[0, 0.28, 0]} />
          </Canvas>
          <ViewOptions />
          {activeTab === 'builder' ? (
            <>
              <DriveHud />
              <StructureHud />
              <Inspector />
              <div className="canvas-hint">Right-click a face to add the next joint or link</div>
            </>
          ) : (
            <>
              <AxisLegend />
              <FramesHud />
              <DhPanel />
              <FrameEditor />
            </>
          )}
          <ContextMenu />
        </main>
      </div>
    </div>
  )
}
