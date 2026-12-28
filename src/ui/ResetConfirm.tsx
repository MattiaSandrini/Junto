import { useEffect } from 'react'

export function ResetConfirm({
  onCancel,
  onConfirm,
}: {
  onCancel: () => void
  onConfirm: () => void
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCancel])

  return (
    <div
      className="modal-backdrop"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onCancel()
      }}
    >
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="reset-title"
        aria-describedby="reset-desc"
      >
        <h3 id="reset-title">Reset workspace?</h3>
        <p id="reset-desc">
          This removes every joint, link and the end effector from the workspace. Export the
          project first if you want to keep it.
        </p>
        <div className="modal-actions">
          <button className="btn" type="button" autoFocus onClick={onCancel}>
            Cancel
          </button>
          <button className="btn danger" type="button" onClick={onConfirm}>
            Reset
          </button>
        </div>
      </div>
    </div>
  )
}
