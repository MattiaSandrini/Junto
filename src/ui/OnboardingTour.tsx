import { useCallback, useEffect, useRef, useState } from 'react'
import { useAppStore, type ActiveTab } from '../store'

const TOUR_KEY = 'junto.tour.v1'
const CARD_WIDTH = 300

interface TourStep {
  /** Element to outline and anchor the card to; null for the open canvas. */
  target: string | null
  tab: ActiveTab
  text: string
}

const STEPS: TourStep[] = [
  {
    target: null,
    tab: 'builder',
    text: 'Right-click a face of the base plate, a joint or a link to add joints, links and the gripper. Select anything to edit it.',
  },
  {
    target: '.fg-drives-panel',
    tab: 'builder',
    text: 'Drag a slider to move the joints — θ for revolute, d for prismatic. Reset zeroes them.',
  },
  {
    target: '#tab-frames',
    tab: 'frames',
    text: 'In Frames, place the DH frames on the robot and press DH check: the table is derived from your frames. View and Snapshot live in the header.',
  },
  {
    target: 'button[aria-label="Project actions"]',
    tab: 'builder',
    text: "Now it's your turn: pick a preset, or start a fresh manipulator from Reset workspace. Right-click a face to attach joints. Remember to Export the robot to save your progress.",
  },
]

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

function isFirstVisit(): boolean {
  try {
    if (localStorage.getItem(TOUR_KEY)) return false
    localStorage.setItem(TOUR_KEY, '1')
    return true
  } catch {
    return false
  }
}

/** First-run mini tour: four non-blocking cards pointing at the main panels. */
export function OnboardingTour() {
  const tourNonce = useAppStore((s) => s.tourNonce)
  const setActiveTab = useAppStore((s) => s.setActiveTab)
  const [open, setOpen] = useState(isFirstVisit)
  const [step, setStep] = useState(0)
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const lastNonce = useRef(tourNonce)

  const close = useCallback(() => {
    setOpen(false)
    setStep(0)
  }, [])

  // Reopen from the header menu (⋯ → Tour).
  useEffect(() => {
    if (tourNonce === lastNonce.current) return
    lastNonce.current = tourNonce
    setStep(0)
    setOpen(true)
  }, [tourNonce])

  // Each step lives in a specific tab.
  useEffect(() => {
    if (!open) return
    setActiveTab(STEPS[step].tab)
  }, [open, step, setActiveTab])

  // Outline the target and position the card next to it.
  useEffect(() => {
    if (!open) return
    const stepDef = STEPS[step]
    const measure = () => {
      const el = stepDef.target
        ? (document.querySelector(stepDef.target) as HTMLElement | null)
        : null
      el?.classList.add('tour-focus')
      const vw = window.innerWidth
      const vh = window.innerHeight
      if (!el) {
        setPos({ left: Math.round(vw - 56 - CARD_WIDTH), top: Math.round(vh - 240) })
      } else {
        const r = el.getBoundingClientRect()
        if (step === 1) {
          setPos({
            left: Math.round(clamp(r.right + 14, 56, vw - 56 - CARD_WIDTH)),
            top: Math.round(clamp(r.top, 90, vh - 170)),
          })
        } else {
          // Keep clear of the header's bottom rule (header ends at y = 96).
          setPos({
            left: Math.round(clamp(r.left + r.width / 2 - CARD_WIDTH / 2, 56, vw - 56 - CARD_WIDTH)),
            top: Math.round(Math.max(r.bottom + 16, 112)),
          })
        }
      }
      return el
    }
    let el: HTMLElement | null = null
    const raf = requestAnimationFrame(() => {
      el = measure()
    })
    const onResize = () => {
      el?.classList.remove('tour-focus')
      el = measure()
    }
    window.addEventListener('resize', onResize)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', onResize)
      el?.classList.remove('tour-focus')
    }
  }, [open, step])

  // Esc closes; clicking outside the card also closes.
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    const onDown = (e: PointerEvent) => {
      if (cardRef.current && !cardRef.current.contains(e.target as Node)) close()
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onDown)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onDown)
    }
  }, [open, close])

  if (!open) return null

  const last = step === STEPS.length - 1
  return (
    <div
      ref={cardRef}
      className="fg-tour"
      role="dialog"
      aria-label="Quick tour"
      style={{ left: pos?.left ?? -9999, top: pos?.top ?? -9999 }}
    >
      <div className="fg-tour-kicker">
        Quick tour · {step + 1} / {STEPS.length}
      </div>
      <p className="fg-tour-text">{STEPS[step].text}</p>
      <div className="fg-tour-actions">
        <button type="button" className="fg-tour-skip" onClick={close}>
          Skip
        </button>
        <button
          type="button"
          className="fg-ghost fg-tour-next"
          onClick={() => (last ? close() : setStep(step + 1))}
        >
          {last ? 'Got it' : 'Next'}
        </button>
      </div>
    </div>
  )
}
