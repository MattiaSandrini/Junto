import { useEffect } from 'react'
import { Canvas } from '@react-three/fiber'
import { ContactShadows, OrbitControls } from '@react-three/drei'
import { useAppStore } from './store'
import { JuntoScene } from './scene/JuntoScene'
import { CameraRig, SnapshotBridge } from './scene/CameraRig'
import { FoglioHeader } from './ui/FoglioHeader'
import { ContextMenu } from './ui/ContextMenu'
import { DhPanel } from './ui/DhPanel'
import { BuilderMargin } from './ui/BuilderMargin'
import { SelectionPanel } from './ui/SelectionPanel'
import { DrivesPanel } from './ui/DrivesPanel'
import { FrameInspector } from './ui/FrameInspector'
import { FramesMargin } from './ui/FramesMargin'
import { OnboardingTour } from './ui/OnboardingTour'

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
    <div className={`app fg fg-${activeTab}`}>
      <div className="fg-sheet" aria-hidden="true" />
      <FoglioHeader />

      <main
        id="workspace-view"
        className="fg-main"
        role="tabpanel"
        aria-labelledby={activeTab === 'builder' ? 'tab-builder' : 'tab-frames'}
      >
        <div className="fg-figure">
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
            <hemisphereLight args={['#ffffff', '#c9cdc4', 0.6]} />
            <directionalLight position={[4, 7, 5]} intensity={1.75} />
            <directionalLight position={[-3.5, 2.5, -2.5]} intensity={0.55} />
            <JuntoScene />
            <CameraRig />
            <SnapshotBridge />
            <ContactShadows
              position={[0, -0.061, 0]}
              opacity={0.32}
              scale={2.6}
              blur={2.4}
              far={1.8}
              color="#18232d"
            />
            <OrbitControls makeDefault enableDamping={false} target={[0, 0.28, 0]} />
          </Canvas>
        </div>

        {activeTab === 'builder' ? (
          <>
            <div className="fg-stack">
              <BuilderMargin />
              <DrivesPanel />
              <SelectionPanel />
            </div>
          </>
        ) : (
          <>
            <div className="fg-stack">
              <FramesMargin />
              <FrameInspector />
            </div>
            <DhPanel />
          </>
        )}

        <ContextMenu />
      </main>

      <OnboardingTour />

      <aside className="fg-mobile" role="note" aria-label="Desktop only">
        <img src="/favicon.svg" width="56" height="56" alt="" />
        <h1>Junto</h1>
        <p>
          Junto is a desktop-first 3D lab. Open it on a computer with a window at least
          980&nbsp;px wide to build robots and place DH frames.
        </p>
        <a
          href="https://github.com/MattiaSandrini/Junto"
          target="_blank"
          rel="noreferrer noopener"
        >
          github.com/MattiaSandrini/Junto <span aria-hidden="true">↗</span>
        </a>
      </aside>

      <footer className="fg-foot">
        <a
          href="https://github.com/MattiaSandrini/Junto"
          target="_blank"
          rel="noreferrer noopener"
        >
          github.com/MattiaSandrini/Junto <span aria-hidden="true">↗</span>
        </a>
      </footer>
    </div>
  )
}
