import { useMemo } from 'react'
import { create } from 'zustand'
import {
  createPreset,
  insertJoint,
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

export interface DraftJoint {
  type: JointType
  /** Index of the parent joint; -1 means the base (world) frame. */
  parentIndex: number
  offset: Vec3
  axis: Vec3
}

interface AppState {
  project: Project
  q: Record<string, number>
  selectedJointId: string | null
  draft: DraftJoint | null
  selectJoint: (id: string | null) => void
  beginAdd: (type: JointType) => void
  updateDraft: (patch: Partial<DraftJoint>) => void
  cancelDraft: () => void
  confirmDraft: () => void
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
  draft: null,

  selectJoint: (id) => set({ selectedJointId: id, draft: null }),

  beginAdd: (type) =>
    set((state) => {
      const joints = state.project.joints
      const selectedIndex = joints.findIndex((j) => j.id === state.selectedJointId)
      const parentIndex = selectedIndex >= 0 ? selectedIndex : joints.length - 1
      return {
        draft: {
          type,
          parentIndex,
          offset: parentIndex === -1 ? [0, 0, 0] : [0.35, 0, 0],
          axis: [0, 0, 1],
        },
      }
    }),

  updateDraft: (patch) =>
    set((state) => (state.draft ? { draft: { ...state.draft, ...patch } } : {})),

  cancelDraft: () => set({ draft: null }),

  confirmDraft: () =>
    set((state) => {
      const draft = state.draft
      if (!draft) return {}
      const id = nextJointId(state.project)
      const joint: Joint = {
        id,
        type: draft.type,
        offset: draft.offset,
        axis: draft.axis,
      }
      return {
        project: insertJoint(state.project, draft.parentIndex, joint),
        q: { ...state.q, [id]: 0 },
        selectedJointId: id,
        draft: null,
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
        draft: state.draft && joints.length === 0 ? null : state.draft,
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
        draft: null,
      }
    }),

  setProject: (project) =>
    set({
      project,
      q: {},
      selectedJointId: project.joints[0]?.id ?? null,
      draft: null,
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

export const DRAFT_JOINT_ID = '__draft__'

/** The chain as it will look if the pending draft joint is confirmed. */
export function usePreviewProject(): { project: Project; draftId: string | null } {
  const project = useAppStore((s) => s.project)
  const draft = useAppStore((s) => s.draft)
  return useMemo(() => {
    if (!draft) return { project, draftId: null }
    const joint: Joint = {
      id: DRAFT_JOINT_ID,
      type: draft.type,
      offset: draft.offset,
      axis: draft.axis,
    }
    return {
      project: insertJoint(project, draft.parentIndex, joint),
      draftId: DRAFT_JOINT_ID,
    }
  }, [project, draft])
}
