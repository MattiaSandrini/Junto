import { create } from 'zustand'
import {
  baseHasChild,
  createPreset,
  emptyProject,
  insertJoint,
  jointHasChildJoint,
  jointHasChildLink,
  linkHasChildJoint,
  makeLink,
  nextJointId,
  removeJoint,
  type Joint,
  type JointType,
  type Link,
  type PresetName,
  type Project,
} from './domain/sketch'
import { DEFAULT_LINK_LENGTH } from './domain/attach'
import type { DHConvention } from './domain/dh'
import { normalize } from './domain/math'
import { clampJointValue } from './domain/limits'
import { loadStored, scheduleStoredSave } from './storePersistence'
import type { ContextMenuState, Selection, ViewName } from './storeTypes'

export type { ContextMenuState, MenuTarget, Selection, ViewName } from './storeTypes'

interface AppState {
  project: Project
  q: Record<string, number>
  selection: Selection | null
  contextMenu: ContextMenuState | null
  viewRequest: { view: ViewName; nonce: number } | null
  snapshotNonce: number
  selectJoint: (id: string | null) => void
  selectLink: (id: string) => void
  openContextMenu: (menu: ContextMenuState) => void
  closeContextMenu: () => void
  placeJointFromMenu: (type: JointType) => void
  addLinkFromMenu: () => void
  placeEndFromMenu: () => void
  resetWorkspace: () => void
  removeJoint: (id: string) => void
  updateJoint: (id: string, patch: Partial<Pick<Joint, 'type' | 'offset' | 'axis'>>) => void
  updateLink: (id: string, patch: Partial<Pick<Link, 'offset' | 'axis' | 'length'>>) => void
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

const selectionAfterJointRemoval = (project: Project, selection: Selection | null): Selection | null => {
  if (!selection) return null
  if (selection.kind === 'joint') return firstJointSelection(project)
  const linkExists = project.links.some((l) => l.id === selection.id)
  return linkExists ? selection : firstJointSelection(project)
}

export const useAppStore = create<AppState>((set) => ({
  project: initial.project,
  q: initial.q,
  selection: firstJointSelection(initial.project),
  contextMenu: null,
  viewRequest: null,
  snapshotNonce: 0,

  selectJoint: (id) =>
    set({
      selection: id ? { kind: 'joint', id } : null,
      contextMenu: null,
    }),

  selectLink: (id) =>
    set({
      selection: { kind: 'link', id },
      contextMenu: null,
    }),

  openContextMenu: (menu) => set({ contextMenu: menu }),

  closeContextMenu: () => set({ contextMenu: null }),

  placeJointFromMenu: (type) =>
    set((state) => {
      const ctx = state.contextMenu
      if (!ctx) return {}
      const t = ctx.target
      // Joints mount on a free link end/side, on an empty base, or on a free
      // prismatic rail end (rail ends take joints only).
      const allowed =
        (t.kind === 'link' && !linkHasChildJoint(state.project, t.sourceId)) ||
        (t.kind === 'base' && !baseHasChild(state.project)) ||
        (t.kind === 'rail' && !jointHasChildJoint(state.project, t.sourceId))
      if (!allowed) return { contextMenu: null }
      const id = nextJointId(state.project)
      const joint: Joint = { id, type, offset: t.offset, axis: normalize(t.axis) }
      return {
        project: insertJoint(state.project, t.parentIndex, joint),
        q: { ...state.q, [id]: 0 },
        selection: { kind: 'joint', id },
        contextMenu: null,
      }
    }),

  addLinkFromMenu: () =>
    set((state) => {
      const ctx = state.contextMenu
      if (!ctx) return {}
      const t = ctx.target
      // Links only mount on a joint that has no outgoing link yet, or on an empty base.
      const allowed =
        (t.kind === 'joint' && !jointHasChildLink(state.project, t.sourceId)) ||
        (t.kind === 'base' && !baseHasChild(state.project))
      if (!allowed) return { contextMenu: null }
      const link = makeLink(state.project.links, {
        parentJointId: t.parentJointId,
        offset: t.offset,
        axis: normalize(t.axis),
        length: DEFAULT_LINK_LENGTH,
      })
      return {
        project: { ...state.project, links: [...state.project.links, link] },
        selection: { kind: 'link', id: link.id },
        contextMenu: null,
      }
    }),

  placeEndFromMenu: () =>
    set((state) => {
      const ctx = state.contextMenu
      if (!ctx) return {}
      const t = ctx.target
      const allowed =
        (t.kind === 'link' &&
          t.surface === 'end' &&
          !linkHasChildJoint(state.project, t.sourceId)) ||
        (t.kind === 'rail' && t.parentIndex === state.project.joints.length - 1)
      if (!allowed) return { contextMenu: null }
      return {
        project: { ...state.project, tool: { offset: t.offset }, eePlaced: true },
        contextMenu: null,
      }
    }),

  resetWorkspace: () =>
    set(() => ({
      project: emptyProject(),
      q: {},
      selection: null,
      contextMenu: null,
    })),

  removeJoint: (id) =>
    set((state) => {
      const project = removeJoint(state.project, id)
      const q = { ...state.q }
      delete q[id]
      return {
        project,
        q,
        selection: selectionAfterJointRemoval(project, state.selection),
      }
    }),

  updateJoint: (id, patch) =>
    set((state) => ({
      project: {
        ...state.project,
        joints: state.project.joints.map((j) => (j.id === id ? { ...j, ...patch } : j)),
      },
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

  setQ: (id, value) =>
    set((state) => {
      const joint = state.project.joints.find((j) => j.id === id)
      const clamped = joint ? clampJointValue(joint, value) : value
      return { q: { ...state.q, [id]: clamped } }
    }),

  resetQ: () => set({ q: {} }),

  loadPreset: (name) =>
    set(() => {
      const project = createPreset(name)
      return {
        project,
        q: {},
        selection: firstJointSelection(project),
        contextMenu: null,
      }
    }),

  setProject: (project) =>
    set({
      project,
      q: {},
      selection: firstJointSelection(project),
      contextMenu: null,
    }),

  setView: (view) =>
    set((state) => ({
      viewRequest: { view, nonce: (state.viewRequest?.nonce ?? 0) + 1 },
    })),

  requestSnapshot: () =>
    set((state) => ({ snapshotNonce: state.snapshotNonce + 1 })),
}))

useAppStore.subscribe((state) => {
  scheduleStoredSave({ project: state.project, q: state.q })
})
