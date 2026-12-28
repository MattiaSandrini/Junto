import { useAppStore } from '../store'

export function ViewOptions() {
  const setView = useAppStore((s) => s.setView)
  const requestSnapshot = useAppStore((s) => s.requestSnapshot)
  return (
    <div className="view-dock">
      <span className="view-dock-title">View</span>
      <div className="view-actions">
        <button
          className="view-icon-btn"
          type="button"
          title="Isometric view (Home)"
          aria-label="Isometric view"
          aria-keyshortcuts="Home"
          onClick={() => setView('iso')}
        >
          <svg width="17" height="17" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4">
            <path d="M2.5 6.2 8 3l5.5 3.2v5.6L8 15l-5.5-3.2V6.2Z" strokeLinejoin="round" />
            <path d="M2.5 6.2 8 9.4l5.5-3.2M8 9.4V15" strokeLinejoin="round" />
          </svg>
          <span>Iso</span>
        </button>
        <button
          className="view-icon-btn"
          type="button"
          title="Save snapshot (white background)"
          aria-label="Save snapshot"
          onClick={requestSnapshot}
        >
          <svg width="17" height="17" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4">
            <path d="M2 5.2h2.2l.9-1.4h5.8l.9 1.4H14v7.3H2V5.2Z" strokeLinejoin="round" />
            <circle cx="8" cy="8.7" r="2.1" />
          </svg>
          <span>Snapshot</span>
        </button>
      </div>
    </div>
  )
}
