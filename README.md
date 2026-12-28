# Junto

**Junto** *(from Italian «giunto» — joint; read /ˈdʒunto/)* is a browser-based lab for
learning the **Denavit–Hartenberg convention** by hand: build a stylized robot chain
from joints and links, then assign the reference frames yourself and derive the DH table.

> **Status:** early development (M1 — Robot Builder). The hosted version will live at
> <https://junto.sandrini.cc>.

## Planned features

### Module 1 — Robot Builder (available now)
- Add **revolute** (cylinder) and **prismatic** (square block + sliding rail) joints with
  a right-click context menu on the 3D scene: click a face of the base plate, a joint, a
  link or a prismatic rail end to attach there. The new object snaps to the clicked face
  with its axis along the face normal.
- Serial chains alternate joint → link → joint: a joint accepts one outgoing link, a link
  accepts one child joint, and the base accepts either only while empty. Occupied faces
  say so in the context menu.
- **Links are explicit placed beams** (default length 0.4, editable in the selection HUD
  from 0.05) mounted on their support joint or the base; their far end and side are valid
  attach surfaces for the next joint.
- Select a joint to orient it with the on-object RGB rotation rings or the `RX°/RY°/RZ°`
  fields in the bottom selection HUD. Delete removes the selected joint or link.
- **End effector**: violet C-shaped gripper placed from the context menu on a free
  terminal link end or on the rail end of the last prismatic joint.
- **Drive HUD** (right): θ/d rows with editable numeric inputs and clamped sliders
  (revolute ±180°, prismatic ±rail travel), with a Reset that only zeroes `q`.
- **Structure HUD** (left): Joints and Links as separate sections, with support and length
  details for each link.
- **View dock** (bottom-right): light 3D ViewCube with clickable faces/edges/corners, an
  **Iso** button and **Save JPG**.
- **Save JPG**: white-background snapshot with a *Kinematic schematic* overlay — RGB
  frame triads, double-headed revolute arcs and prismatic arrows, double-arrow link
  dimensions, and a legend bar. Dense chains automatically switch to a compact export:
  smaller frames without axis letters, symbol-only tags (`F`/`L`/`θ`/`d`) with leaders,
  and a clean `LINKS / JOINTS / FRAMES` parameter table below the render.
- **Presets**: 2R planar, 3R spatial, SCARA.
- **Persistence**: autosave in `localStorage`; JSON export/import; reset confirmation.

### Module 2 — Frames Lab (coming next)
- Candidate geometry is computed for you: joint axes, common normals, intersections.
- Place frames `F0 … Fn` with snapping and immediate rule-by-rule DH validation.
- Junto extracts `θ, d, a, α` from your frames and shows the 4×4 matrices and the
  cumulative transform.
- Invalid frames are flagged with the rule that was broken; you can still force them
  and see the computed parameters, the residual and the end-effector deviation.
- Toggle between the **standard** (default) and **modified (Craig)** conventions.

## Conventions

| Convention | Index | Transform |
| --- | --- | --- |
| Standard (classic, default) | `i = 1..n`, distal frames | `T = Rz(θ) Tz(d) Tx(a) Rx(α)` |
| Modified (Craig) | `i = 1..n`, proximal frames | `T = Rx(α) Tx(a) Rz(θ) Tz(d)` |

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
