import { create } from 'zustand'
import {
  createPreset,
  nextJointId,
  parseProject,
  type Joint,
  type JointType,
  type PresetName,
  type Project,
} from './domain/sketch'
import type { DHConvention } from './domain/dh'
import type { Vec3 } from './domain/math'

const STORAGE_KEY = 'junto.project.v1'

interface StoredState {
  project: Project
  q: Record<string, number>
}

function loadStored(): StoredState | null {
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

interface AppState {
  project: Project
  q: Record<string, number>
  selectedJointId: string | null
  selectJoint: (id: string | null) => void
  addJoint: (type: JointType) => void
  removeJoint: (id: string) => void
  updateJoint: (id: string, patch: Partial<Pick<Joint, 'type' | 'offset' | 'axis'>>) => void
  updateToolOffset: (offset: Vec3) => void
  setConvention: (convention: DHConvention) => void
  setQ: (id: string, value: number) => void
  resetQ: () => void
  loadPreset: (name: PresetName) => void
  setProject: (project: Project) => void
}

const initial = loadStored() ?? (() => {
  const project = createPreset('2R planar')
  return { project, q: {} as Record<string, number> }
})()

export const useAppStore = create<AppState>((set) => ({
  project: initial.project,
  q: initial.q,
  selectedJointId: initial.project.joints[0]?.id ?? null,

  selectJoint: (id) => set({ selectedJointId: id }),

  addJoint: (type) =>
    set((state) => {
      const id = nextJointId(state.project)
      const first = state.project.joints.length === 0
      const joint: Joint = {
        id,
        type,
        offset: first ? [0, 0, 0] : [0.35, 0, 0],
        axis: [0, 0, 1],
      }
      return {
        project: { ...state.project, joints: [...state.project.joints, joint] },
        selectedJointId: id,
        q: { ...state.q, [id]: 0 },
      }
    }),

  removeJoint: (id) =>
    set((state) => {
      const joints = state.project.joints.filter((j) => j.id !== id)
      const q = { ...state.q }
      delete q[id]
      const selected =
        state.selectedJointId === id
          ? (joints[0]?.id ?? null)
          : state.selectedJointId
      return {
        project: { ...state.project, joints },
        q,
        selectedJointId: selected,
      }
    }),

  updateJoint: (id, patch) =>
    set((state) => ({
      project: {
        ...state.project,
        joints: state.project.joints.map((j) => (j.id === id ? { ...j, ...patch } : j)),
      },
    })),

  updateToolOffset: (offset) =>
    set((state) => ({
      project: { ...state.project, tool: { offset } },
    })),

  setConvention: (convention) =>
    set((state) => ({ project: { ...state.project, convention } })),

  setQ: (id, value) => set((state) => ({ q: { ...state.q, [id]: value } })),

  resetQ: () => set({ q: {} }),

  loadPreset: (name) =>
    set(() => {
      const project = createPreset(name)
      return {
        project,
        q: {},
        selectedJointId: project.joints[0]?.id ?? null,
      }
    }),

  setProject: (project) =>
    set({
      project,
      q: {},
      selectedJointId: project.joints[0]?.id ?? null,
    }),
}))

let saveTimer: number | undefined
useAppStore.subscribe((state) => {
  if (typeof window === 'undefined') return
  window.clearTimeout(saveTimer)
  saveTimer = window.setTimeout(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ project: state.project, q: state.q }),
      )
    } catch {
      // storage full or unavailable: ignore
    }
  }, 200)
})
