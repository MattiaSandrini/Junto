/**
 * Scene palette — the Foglio plate: paper ground, ink lines, slate links,
 * light grey joints and a single red accent for whatever is selected.
 * Single source of truth for every colour used by the 3D materials.
 */
export const SCENE = {
  paper: '#eff1ec',
  ink: '#18232d',
  inkMuted: '#5d6a74',
  slate: '#46525d',
  /** Slightly lighter slate for hover on links. */
  slateHover: '#5d6b78',
  plateTop: '#d2d5cc',
  plateSide: '#b4b9b0',
  plateBottom: '#9ea39a',
  jointBody: '#b7bab2',
  jointCap: '#e2e4dd',
  jointRail: '#6b7a85',
  jointRailEnd: '#9aa5ab',
  tool: '#55626e',
  /** Selection / hover accent, same red as the plate. */
  accent: '#bd3a27',
  ok: '#2a7a4b',
  /** Frames Lab translucent body. */
  neutral: '#6c7a85',
  /** Unchecked frame origin dot. */
  idleDot: '#8a959b',
  axisX: '#b3372a',
  axisY: '#2a7a4b',
  axisZ: '#2c5aa0',
  /** Floor drafting grid: 10 cm cells and 50 cm major lines. */
  gridMinor: '#c2cac5',
  gridMajor: '#8f9b96',
} as const

export const HIGHLIGHT = SCENE.accent
