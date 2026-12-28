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

export interface MenuTarget {
  kind: 'base' | 'joint' | 'ee'
  label: string
  endpoint: LinkEndpoint
  parentIndex?: number
  offset?: Vec3
  axis?: Vec3
  surface?: string
}

export interface ContextMenuState {
  x: number
  y: number
  target: MenuTarget
}

export interface LinkPickState {
  from: LinkEndpoint
}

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
  selection: Selection | null
  contextMenu: ContextMenuState | null
  linkPick: LinkPickState | null
  viewRequest: { view: ViewName; nonce: number } | null
  snapshotNonce: number
  selectJoint: (id: string | null) => void
  selectLink: (id: string) => void
  openContextMenu: (menu: ContextMenuState) => void
  closeContextMenu: () => void
  placeJointFromMenu: (type: JointType) => void
  startLinkFromMenu: () => void
  cancelLinkPick: () => void
  pickLinkEndpoint: (endpoint: LinkEndpoint) => void
  removeJoint: (id: string) => void
  updateJoint: (id: string, patch: Partial<Pick<Joint, 'type' | 'offset' | 'axis'>>) => void
  updateToolOffset: (offset: Vec3) => void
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
  contextMenu: null,
  linkPick: null,
  viewRequest: null,
  snapshotNonce: 0,

  selectJoint: (id) =>
    set({
      selection: id ? { kind: 'joint', id } : null,
      contextMenu: null,
      linkPick: null,
    }),

  selectLink: (id) =>
    set({
      selection: { kind: 'link', id },
      contextMenu: null,
      linkPick: null,
    }),

  openContextMenu: (menu) => set({ contextMenu: menu }),

  closeContextMenu: () => set({ contextMenu: null }),

  placeJointFromMenu: (type) =>
    set((state) => {
      const ctx = state.contextMenu
      if (!ctx) return {}
      const t = ctx.target
      if (t.kind === 'ee' || t.offset === undefined || t.axis === undefined) return {}
      const parentIndex = t.kind === 'base' ? -1 : (t.parentIndex ?? -1)
      const id = nextJointId(state.project)
      const joint: Joint = { id, type, offset: t.offset, axis: t.axis }
      return {
        project: insertJoint(state.project, parentIndex, joint),
        q: { ...state.q, [id]: 0 },
        selection: { kind: 'joint', id },
        contextMenu: null,
        linkPick: null,
      }
    }),

  startLinkFromMenu: () =>
    set((state) => {
      const ctx = state.contextMenu
      if (!ctx) return {}
      return {
        linkPick: { from: ctx.target.endpoint },
        selection: null,
        contextMenu: null,
      }
    }),

  cancelLinkPick: () => set({ linkPick: null }),

  pickLinkEndpoint: (endpoint) =>
    set((state) => {
      const lp = state.linkPick
      if (!lp) return {}
      if (endpoint === lp.from) return {}
      const link = makeLink(state.project.links, lp.from, endpoint)
      return {
        project: { ...state.project, links: [...state.project.links, link] },
        selection: { kind: 'link', id: link.id },
        linkPick: null,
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
        contextMenu: null,
        linkPick: null,
      }
    }),

  setProject: (project) =>
    set({
      project,
      q: {},
      selection: firstJointSelection(project),
      contextMenu: null,
      linkPick: null,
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
