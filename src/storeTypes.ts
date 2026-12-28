import type { Vec3 } from './domain/math'

export type ViewName = 'iso' | 'top' | 'bottom' | 'front' | 'back' | 'left' | 'right'

export type ActiveTab = 'builder' | 'frames'

export type LayoutMode = 'chain' | 'canvas'

export type Selection =
  | { kind: 'joint'; id: string }
  | { kind: 'link'; id: string }
  | { kind: 'frame'; id: string }
  | { kind: 'ee' }

export interface MenuTarget {
  kind: 'base' | 'joint' | 'link' | 'rail'
  label: string
  /** Joint id or link id owning the clicked face ('base' for the base plate). */
  sourceId: string
  /** Support joint for the new object; null = base (world) frame. */
  parentJointId: string | null
  /** Serial insertion index for new joints (-1 = base). */
  parentIndex: number
  offset: Vec3
  axis: Vec3
  surface: string
}

export interface ContextMenuState {
  x: number
  y: number
  target: MenuTarget
}
