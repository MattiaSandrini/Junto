import { Mesh } from 'three'

/** Default mesh raycast, restored outside neutral/Frames Lab mode. */
export const DEFAULT_RAYCAST = Mesh.prototype.raycast

/** Disable raycasting on visual-only meshes. */
export const NO_RAYCAST = () => null
