import { parseProject } from './domain/projectParser'
import type { Project } from './domain/sketch'

export const STORAGE_KEY = 'junto.project.v1'

export interface StoredState {
  project: Project
  q: Record<string, number>
}

export function loadStored(): StoredState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const data = JSON.parse(raw) as { project?: unknown; q?: Record<string, unknown> }
    const project = parseProject(JSON.stringify(data.project))
    const q: Record<string, number> = {}
    if (data.q && typeof data.q === 'object') {
      for (const [key, value] of Object.entries(data.q)) {
        if (typeof value === 'number' && Number.isFinite(value)) q[key] = value
      }
    }
    return { project, q }
  } catch {
    return null
  }
}

let saveTimer: number | undefined

export function scheduleStoredSave(state: StoredState): void {
  if (typeof window === 'undefined') return
  window.clearTimeout(saveTimer)
  saveTimer = window.setTimeout(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // storage full or unavailable: ignore
    }
  }, 200)
}
