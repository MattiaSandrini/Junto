import { create } from 'zustand'
import {
  canAttachJoint,
  canAttachLink,
  canPlaceEndEffector,
  createPreset,
  emptyProject,
  insertJoint,
  makeLink,
  nextJointId,
  removeJoint,
  type Frame,
  type Joint,
  type JointType,
  type Link,
  type PresetName,
  type Project,
  sketchFK,
} from './domain/sketch'
import {
  DH_BASE_FRAME_ID,
  canonicalFrameLocals,
  frame0LocalPose,
  orderedFrames,
} from './domain/frames'
import { DEFAULT_LINK_LENGTH, jointMountLift } from './domain/attach'
import { normalize, type Vec3 } from './domain/math'
import { clampJointValue } from './domain/limits'
import { loadStored, scheduleStoredSave } from './storePersistence'
import { tourProject } from './domain/tourProject'
import type { ActiveTab, ContextMenuState, Selection, ViewName } from './storeTypes'

export type { ActiveTab, ContextMenuState, MenuTarget, Selection, ViewName } from './storeTypes'

interface AppState {
  project: Project
  q: Record<string, number>
  /** Preset the project was loaded from, null for imported/hand-built projects. */
  presetName: PresetName | null
  activeTab: ActiveTab
  /** True only after the user runs DH check; editing frames resets it. */
  framesChecked: boolean
  /** Rotate tool: show the orientation rings by default. */
  showFrameRings: boolean
  /** Frames hidden from the 3D viewport only (DH computation unchanged). */
  hiddenFrameIds: string[]
  selection: Selection | null
  contextMenu: ContextMenuState | null
  viewRequest: { view: ViewName; nonce: number } | null
  snapshotNonce: number
  snapshotMode: 'all' | 'ends'
  /** Incremented to reopen the onboarding tour from the header menu. */
  tourNonce: number
  setActiveTab: (tab: ActiveTab) => void
  checkFrames: () => void
  toggleFrameRings: () => void
  toggleFrameVisibility: (id: string) => void
  setHiddenFrames: (ids: string[]) => void
  selectJoint: (id: string | null) => void
  selectLink: (id: string) => void
  selectFrame: (id: string | null) => void
  selectEndEffector: () => void
  updateFrame: (id: string, patch: Partial<Pick<Frame, 'position' | 'rpy'>>) => void
  showFrameSolution: () => void
  openContextMenu: (menu: ContextMenuState) => void
  closeContextMenu: () => void
  placeJointFromMenu: (type: JointType) => void
  appendJoint: (type: JointType) => void
  addLinkFromMenu: () => void
  placeEndFromMenu: () => void
  removeEndEffector: () => void
  resetWorkspace: () => void
  removeJoint: (id: string) => void
  updateJoint: (id: string, patch: Partial<Pick<Joint, 'type' | 'offset' | 'axis'>>) => void
  updateLink: (id: string, patch: Partial<Pick<Link, 'offset' | 'axis' | 'length'>>) => void
  updateToolOffset: (offset: number[]) => void
  updateToolRpy: (rpy: [number, number, number]) => void
  removeLink: (id: string) => void
  setQ: (id: string, value: number) => void
  resetQ: () => void
  loadPreset: (name: PresetName) => void
  setProject: (project: Project) => void
  setView: (view: ViewName) => void
  requestSnapshot: (mode?: 'all' | 'ends') => void
  requestTour: () => void
}

const stored = loadStored()
const initial = stored ?? (() => {
  const project = tourProject()
  return { project, q: {} as Record<string, number> }
})()

const initialPreset: PresetName | null = null

const firstJointSelection = (project: Project): Selection | null => {
  const first = project.joints[0]
  return first ? { kind: 'joint', id: first.id } : null
}

const firstFrameSelection = (project: Project): Selection | null => {
  const first = project.frames.find((f) => f.jointId !== null)
  return first ? { kind: 'frame', id: first.id } : null
}

const selectionForTab = (project: Project, tab: ActiveTab): Selection | null =>
  tab === 'frames' ? firstFrameSelection(project) : firstJointSelection(project)

const EE_REFERENCE_FRAME_ID = 'frame-ee-reference'

const visibleFrameIds = (project: Project): Set<string> =>
  new Set([DH_BASE_FRAME_ID, ...project.frames.map((f) => f.id), EE_REFERENCE_FRAME_ID])

const pruneHiddenFrames = (project: Project, hidden: string[]): string[] => {
  const ids = visibleFrameIds(project)
  return hidden.filter((id) => ids.has(id))
}

const selectionAfterJointRemoval = (project: Project, selection: Selection | null): Selection | null => {
  if (!selection) return null
  if (selection.kind === 'frame') {
    const exists = project.frames.some((f) => f.id === selection.id)
    return exists ? selection : firstFrameSelection(project)
  }
  if (selection.kind === 'joint') return firstJointSelection(project)
  if (selection.kind === 'ee') {
    return project.eePlaced ? selection : firstJointSelection(project)
  }
  const linkExists = project.links.some((l) => l.id === selection.id)
  return linkExists ? selection : firstJointSelection(project)
}

export const useAppStore = create<AppState>((set) => ({
  project: initial.project,
  q: initial.q,
  presetName: initialPreset,
  activeTab: 'builder',
  framesChecked: false,
  showFrameRings: true,
  hiddenFrameIds: [],
  selection: null,
  contextMenu: null,
  viewRequest: null,
  snapshotNonce: 0,
  snapshotMode: 'all',
  tourNonce: 0,

  setActiveTab: (tab) =>
    set((state) => ({
      activeTab: tab,
      selection: selectionForTab(state.project, tab),
      contextMenu: null,
      showFrameRings: true,
    })),

  checkFrames: () => set({ framesChecked: true }),

  toggleFrameRings: () =>
    set((state) => ({ showFrameRings: !state.showFrameRings })),


  toggleFrameVisibility: (id) =>
    set((state) => ({
      hiddenFrameIds: state.hiddenFrameIds.includes(id)
        ? state.hiddenFrameIds.filter((x) => x !== id)
        : [...state.hiddenFrameIds, id],
    })),

  setHiddenFrames: (ids) => set({ hiddenFrameIds: ids }),

  selectJoint: (id) =>
    set((state) => ({
      selection:
        state.activeTab === 'builder' ? (id ? { kind: 'joint', id } : null) : state.selection,
      contextMenu: null,
    })),

  selectLink: (id) =>
    set((state) => ({
      selection:
        state.activeTab === 'builder' ? { kind: 'link', id } : state.selection,
      contextMenu: null,
    })),

  selectEndEffector: () =>
    set((state) => ({
      selection:
        state.activeTab === 'builder' ? { kind: 'ee' } : state.selection,
      contextMenu: null,
    })),

  selectFrame: (id) =>
    set({
      selection: id ? { kind: 'frame', id } : null,
      contextMenu: null,
    }),

  updateFrame: (id, patch) =>
    set((state) => {
      if (id === DH_BASE_FRAME_ID) {
        const fk = sketchFK(state.project, state.q)
        if (!fk.joints[0]) return {}
        const current = frame0LocalPose(state.project, fk)
        const poseChanged = patch.position !== undefined || patch.rpy !== undefined
        return {
          project: {
            ...state.project,
            frame0: {
              position: patch.position ?? current.position,
              rpy: patch.rpy ?? current.rpy,
            },
          },
          framesChecked: poseChanged ? false : state.framesChecked,
        }
      }
      const target = state.project.frames.find((f) => f.id === id)
      if (!target) return {}
      const poseChanged = patch.position !== undefined || patch.rpy !== undefined
      const frames = state.project.frames.map((f) => {
        if (f.id !== id) return f
        return { ...f, ...patch }
      })
      return {
        project: { ...state.project, frames },
        framesChecked: poseChanged ? false : state.framesChecked,
      }
    }),

  showFrameSolution: () =>
    set((state) => {
      const locals = canonicalFrameLocals(state.project, state.q)
      const frames = orderedFrames(state.project).map((frame, index) =>
        index === 0 ? frame : { ...frame, ...locals[index] },
      )
      const project: Project = { ...state.project, frames }
      if (state.project.joints.length > 0) project.frame0 = locals[0]
      return { project, framesChecked: true }
    }),

  openContextMenu: (menu) => set({ contextMenu: menu }),

  closeContextMenu: () => set({ contextMenu: null }),

  placeJointFromMenu: (type) =>
    set((state) => {
      const ctx = state.contextMenu
      if (!ctx) return {}
      const t = ctx.target
      if (!canAttachJoint(state.project, t)) return { contextMenu: null }
      const id = nextJointId(state.project)
      const axis = normalize(t.axis)
      // On the base plate the anchor point is the world origin on the plate
      // top: lift the joint by its own body height so it sits on the plate.
      const lift = t.kind === 'base' ? jointMountLift(type) : 0
      const offset: Vec3 = [
        t.offset[0] + axis[0] * lift,
        t.offset[1] + axis[1] * lift,
        t.offset[2] + axis[2] * lift,
      ]
      const joint: Joint = { id, type, offset, axis }
      return {
        project: insertJoint(state.project, t.parentIndex, joint),
        q: { ...state.q, [id]: 0 },
        framesChecked: false,
        selection: { kind: 'joint', id },
        contextMenu: null,
      }
    }),

  appendJoint: (type) =>
    set((state) => {
      const project = state.project
      const id = nextJointId(project)
      const joint: Joint = { id, type, offset: [0.4, 0, 0], axis: [0, 0, 1] }
      const next = insertJoint(project, project.joints.length - 1, joint)
      return {
        project: next,
        q: { ...state.q, [id]: 0 },
        framesChecked: false,
        selection: { kind: 'joint', id },
      }
    }),

  addLinkFromMenu: () =>
    set((state) => {
      const ctx = state.contextMenu
      if (!ctx) return {}
      const t = ctx.target
      if (!canAttachLink(state.project, t)) return { contextMenu: null }
      // Links are kinematic beams between joint origins: ignore the visual
      // thickness of the surface they were clicked on. The surface only
      // supplies the direction (axis); the link starts at the joint center.
      const link = makeLink(state.project.links, {
        parentJointId: t.parentJointId,
        offset: [0, 0, 0],
        axis: normalize(t.axis),
        length: DEFAULT_LINK_LENGTH,
      })
      return {
        project: { ...state.project, links: [...state.project.links, link] },
        framesChecked: false,
        selection: { kind: 'link', id: link.id },
        contextMenu: null,
      }
    }),

  placeEndFromMenu: () =>
    set((state) => {
      const ctx = state.contextMenu
      if (!ctx) return {}
      const t = ctx.target
      if (!canPlaceEndEffector(state.project, t)) return { contextMenu: null }
      return {
        project: { ...state.project, tool: { offset: t.offset, rpy: [0, 0, 0] }, eePlaced: true },
        framesChecked: false,
        contextMenu: null,
      }
    }),

  removeEndEffector: () =>
    set((state) => ({
      project: {
        ...state.project,
        tool: { offset: [0, 0, 0], rpy: [0, 0, 0] },
        eePlaced: false,
      },
      framesChecked: false,
      contextMenu: null,
      hiddenFrameIds: state.hiddenFrameIds.filter((id) => id !== EE_REFERENCE_FRAME_ID),
      selection:
        state.selection?.kind === 'ee' ? null : state.selection,
    })),

  resetWorkspace: () =>
    set((state) => {
      const project = emptyProject()
      return {
        project,
        q: {},
        presetName: null,
        framesChecked: false,
        hiddenFrameIds: [],
        selection: selectionForTab(project, state.activeTab),
        contextMenu: null,
      }
    }),

  removeJoint: (id) =>
    set((state) => {
      const project = removeJoint(state.project, id)
      const q = { ...state.q }
      delete q[id]
      return {
        project,
        q,
        framesChecked: false,
        hiddenFrameIds: pruneHiddenFrames(project, state.hiddenFrameIds),
        selection: selectionAfterJointRemoval(project, state.selection),
      }
    }),

  updateJoint: (id, patch) =>
    set((state) => ({
      project: {
        ...state.project,
        joints: state.project.joints.map((j) => (j.id === id ? { ...j, ...patch } : j)),
      },
      framesChecked: false,
    })),

  updateLink: (id, patch) =>
    set((state) => ({
      project: {
        ...state.project,
        links: state.project.links.map((l) => (l.id === id ? { ...l, ...patch } : l)),
      },
      framesChecked: false,
    })),

  updateToolOffset: (offset) =>
    set((state) => ({
      project: {
        ...state.project,
        tool: { ...state.project.tool, offset: [offset[0], offset[1], offset[2]] },
      },
      framesChecked: false,
    })),

  updateToolRpy: (rpy) =>
    set((state) => ({
      project: {
        ...state.project,
        tool: { ...state.project.tool, rpy: [rpy[0], rpy[1], rpy[2]] },
      },
      framesChecked: false,
    })),

  removeLink: (id) =>
    set((state) => {
      const links = state.project.links.filter((l) => l.id !== id)
      const sel = state.selection
      return {
        project: { ...state.project, links },
        framesChecked: false,
        selection: sel && sel.kind === 'link' && sel.id === id ? null : sel,
      }
    }),

  setQ: (id, value) =>
    set((state) => {
      const joint = state.project.joints.find((j) => j.id === id)
      const clamped = joint ? clampJointValue(joint, value) : value
      return { q: { ...state.q, [id]: clamped } }
    }),

  resetQ: () => set({ q: {} }),

  loadPreset: (name) =>
    set((state) => {
      const project = createPreset(name)
      return {
        project,
        q: {},
        presetName: name,
        framesChecked: false,
        hiddenFrameIds: [],
        selection: selectionForTab(project, state.activeTab),
        contextMenu: null,
      }
    }),

  setProject: (project) =>
    set((state) => ({
      project,
      q: {},
      presetName: null,
      framesChecked: false,
      hiddenFrameIds: [],
      selection: selectionForTab(project, state.activeTab),
      contextMenu: null,
    })),

  setView: (view) =>
    set((state) => ({
      viewRequest: { view, nonce: (state.viewRequest?.nonce ?? 0) + 1 },
    })),

  requestSnapshot: (mode = 'all') =>
    set((state) => ({
      snapshotNonce: state.snapshotNonce + 1,
      snapshotMode: mode,
      selection: null,
      contextMenu: null,
    })),
  requestTour: () => set((state) => ({ tourNonce: state.tourNonce + 1 })),
}))

useAppStore.subscribe((state) => {
  scheduleStoredSave({ project: state.project, q: state.q })
})
