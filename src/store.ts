import { useMemo } from 'react'
import { create } from 'zustand'
import {
  createPreset,
  insertJoint,
  makeLink,
  nextJointId,
  parseProject,
  removeJoint,
  type Joint,
  type JointType,
  type Link,
  type LinkEndpoint,
  type PresetName,
  type Project,
} from './domain/sketch'
import type { DHConvention } from './domain/dh'
import type { Vec3 } from './domain/math'

const STORAGE_KEY = 'junto.project.v1'

export type ViewName = 'iso' | 'top' | 'bottom' | 'front' | 'back' | 'left' | 'right'

export type Selection =
  | { kind: 'joint'; id: string }
  | { kind: 'link'; id: string }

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
  selection: Selection | null
  draft: DraftJoint | null
  viewRequest: { view: ViewName; nonce: number } | null
  snapshotNonce: number
  selectJoint: (id: string | null) => void
  selectLink: (id: string) => void
  beginAdd: (type: JointType) => void
  updateDraft: (patch: Partial<DraftJoint>) => void
  cancelDraft: () => void
  confirmDraft: () => void
  removeJoint: (id: string) => void
  updateJoint: (id: string, patch: Partial<Pick<Joint, 'type' | 'offset' | 'axis'>>) => void
  updateToolOffset: (offset: Vec3) => void
  addLink: () => void
  updateLink: (id: string, patch: Partial<Pick<Link, 'from' | 'to'>>) => void
  removeLink: (id: string) => void
  setConvention: (convention: DHConvention) => void
  setQ: (id: string, value: number) => void
  resetQ: () => void
  loadPreset: (name: PresetName) => void
  setProject: (project: Project) => void
  setView: (view: ViewName) => void
  requestSnapshot: () => void
}

const initial = loadStored() ?? (() => {
  const project = createPreset('2R planar')
  return { project, q: {} as Record<string, number> }
})()

const firstJointSelection = (project: Project): Selection | null => {
  const first = project.joints[0]
  return first ? { kind: 'joint', id: first.id } : null
}

export const useAppStore = create<AppState>((set) => ({
  project: initial.project,
  q: initial.q,
  selection: firstJointSelection(initial.project),
  draft: null,
  viewRequest: null,
  snapshotNonce: 0,

  selectJoint: (id) =>
    set({
      selection: id ? { kind: 'joint', id } : null,
      draft: null,
    }),

  selectLink: (id) => set({ selection: { kind: 'link', id }, draft: null }),

  beginAdd: (type) =>
    set((state) => {
      const joints = state.project.joints
      const sel = state.selection
      const selectedIndex =
        sel && sel.kind === 'joint' ? joints.findIndex((j) => j.id === sel.id) : -1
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
        selection: { kind: 'joint', id },
        draft: null,
      }
    }),

  removeJoint: (id) =>
    set((state) => {
      const project = removeJoint(state.project, id)
      const q = { ...state.q }
      delete q[id]
      const sel = state.selection
      const selection =
        sel && sel.kind === 'joint' && sel.id === id
          ? firstJointSelection(project)
          : sel && sel.kind === 'link'
            ? project.links.some((l) => l.id === sel.id)
              ? sel
              : firstJointSelection(project)
            : sel
      return { project, q, selection }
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

  addLink: () =>
    set((state) => {
      const joints = state.project.joints
      const from: LinkEndpoint = joints.length > 0 ? joints[joints.length - 1].id : 'base'
      const link = makeLink(state.project.links, from, 'ee')
      return {
        project: { ...state.project, links: [...state.project.links, link] },
        selection: { kind: 'link', id: link.id },
        draft: null,
      }
    }),

  updateLink: (id, patch) =>
    set((state) => ({
      project: {
        ...state.project,
        links: state.project.links.map((l) => (l.id === id ? { ...l, ...patch } : l)),
      },
    })),

  removeLink: (id) =>
    set((state) => {
      const links = state.project.links.filter((l) => l.id !== id)
      const sel = state.selection
      return {
        project: { ...state.project, links },
        selection: sel && sel.kind === 'link' && sel.id === id ? null : sel,
      }
    }),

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
        selection: firstJointSelection(project),
        draft: null,
      }
    }),

  setProject: (project) =>
    set({
      project,
      q: {},
      selection: firstJointSelection(project),
      draft: null,
    }),

  setView: (view) =>
    set((state) => ({
      viewRequest: { view, nonce: (state.viewRequest?.nonce ?? 0) + 1 },
    })),

  requestSnapshot: () =>
    set((state) => ({ snapshotNonce: state.snapshotNonce + 1 })),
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
