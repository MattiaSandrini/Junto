# Junto

**Junto** *(from Italian «giunto» — joint; read /ˈdʒunto/)* is a browser-based lab for
learning the **Denavit–Hartenberg convention** by hand: build a stylized robot chain
from joints and links, then assign the reference frames yourself and derive the DH table.

> **Status:** early development (M2 — Robot Builder + Frames Lab). The hosted version will
> live at <https://junto.sandrini.cc>.

## Features

### Module 1 — Robot Builder
- Add **revolute** (cylinder) and **prismatic** (square block + sliding rail) joints with
  a right-click context menu on the 3D scene: click a face of the base plate, a joint, a
  link or a prismatic rail end to attach there. The new object snaps to the clicked face
  with its axis along the face normal.
- Serial chains alternate joint → link → joint: a joint accepts one outgoing link, a link
  accepts one child joint, and the base accepts either only while empty. Occupied faces
  say so in the context menu.
- **Links are explicit placed beams** (default length 0.4, minimum 0.05; numeric lengths
  are editable in the right-hand Inspector via the *Numeric* toggle, symbolic `Lᵢ` is shown
  by default) mounted on their support joint or the base. A link starts at the support
  joint origin: the clicked face only sets its direction, so `link.length` is the true
  joint-to-joint distance; its far end and side are valid attach surfaces for the next
  joint.
- Select a joint to orient it with the on-object RGB rotation rings or the `RX°/RY°/RZ°`
  fields in the right-hand Inspector. Delete removes the selected joint or link.
- **End effector**: violet C-shaped gripper placed from the context menu on a free
  terminal link end or on the rail end of the last prismatic joint.
- **Studio rails layout**: left rail with **Model** (Structure) and **Drive**, central
  canvas, right rail with the **Inspector** and quick-action shortcuts.
  - Structure: Joints, Links and End effector as separate sections, labeled
    `J₁…Jₙ` / `L₁…Lₙ`, with support endpoint details for each link.
  - Drive: θ/d rows with editable numeric inputs and clamped sliders (revolute ±180°,
    prismatic ±rail travel), with a Reset that only zeroes `q`.
  - Inspector: selected joint/link/EE properties, axis orientation `RX°/RY°/RZ°`, link
    length, and Remove.
- **View cluster** (top-right of canvas): light 3D ViewCube with clickable
  faces/edges/corners, an **Iso** button and **Snapshot**.
- **Snapshot**: white-background snapshot with a *Kinematic schematic* overlay — RGB
  frame triads, double-headed revolute arcs and prismatic arrows, double-arrow link
  dimensions, and a legend bar. Dense chains automatically switch to a compact export:
  smaller frames without axis letters, symbol-only tags (`F`/`L`/`θ`/`d`) with leaders,
  and a clean `LINKS / JOINTS / FRAMES` parameter table below the render.
- **Presets**: 2R planar, 3R spatial, SCARA.
- **Persistence**: autosave in `localStorage`; JSON export/import; reset confirmation.

### Module 2 — Frames Lab
The lab is a two-phase exercise: **place first, check later**.
- **Placement phase (default)** — the Frames rail on the left lists the anchored `F_b`
  reference on the base plate first, then the editable `F₀` DH base frame on joint 1, one
  frame per joint (`F₁ … Fₙ`) and the anchored `F_e` tool reference with neutral state: no
  validation marks, no DH parameters, no matrix or solution are shown while you position frames.
- **Frame editing**: select a frame in the list or in the 3D scene; edit local
  position and RPY in the right-rail frame editor under the DH table, or drag the RGB
  orientation rings (5° steps). Frames are attached to their joint's distal frame, so
  they follow the robot as you drive it.
- **DH check**: when all frames are placed, press **DH check** in the right-rail DH panel. Only
  then the frames are validated rule by rule and the table is built:
  - standard: `z_k` on joint `k+1` axis in the same positive direction as the joint,
    `z_n` on the last joint axis, `x_i ⟂ z_{i-1}`, `x_i ⟂ z_i`, origin on the common
    normal; `F₀` is validated against joint 1 (same direction and on its axis).
- After the check the HUD shows valid/invalid states, the frame editor lists
  the rules, and the DH panel shows a mixed symbolic table (joint variable θ or d,
  link lengths named `L₁…Lₙ`, including sums such as `L₃ + L₄` when a fixed distance
  spans adjacent links; symbolic by default, the Numeric toggle in the link Length
  field switches to numbers; null entries `0`, fixed angles in degrees) plus the
  `OK` / `error` status pill. Invalid frames are not blocked: the
  table is still filled, but the status reads `error` until the frame rules pass.
- **Visibility**: each frame row in the Frames HUD has an eye toggle to hide/show that
  frame in the viewport without changing the DH computation, plus an **All** toggle in
  the panel header to hide/show every frame at once. Selecting a frame shows X/Y/Z
  labels on its axes.
- **Re-checking**: editing any frame pose (fields, rings) returns to the placement phase
  and hides the results until **DH check** is pressed again. **Show solution** is available after the check and places all frames on the
  canonical DH solution.
- **Persistence**: project schema v2 stores the frames; v1 projects migrate
  automatically with default frames.

## Conventions

Only the standard (distal-frame) Denavit–Hartenberg convention is supported:
`i = 1..n`, `T = Rz(θ) Tz(d) Tx(a) Rx(α)`.

## Development

Requires Node.js 22+.

```bash
npm install
npm run dev        # local dev server
npm run typecheck  # TypeScript checks
npm test           # unit tests (Vitest)
npm run build      # production build into dist/
```

The kinematics core lives in `src/domain/` (pure TypeScript, no React or three.js)
and is covered by unit tests; the 3D viewport uses React Three Fiber.

## License

[MIT](LICENSE)
