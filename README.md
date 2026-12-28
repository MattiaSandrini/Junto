# Junto

**Junto** *(from Italian «giunto» — joint; read /ˈdʒunto/)* is a browser-based lab for
learning the **Denavit–Hartenberg convention** by hand: build a stylized robot chain
from joints and links, then assign the reference frames yourself and derive the DH table.

> **Status:** early development (M1 — robot builder). The hosted version will live at
> <https://junto.sandrini.cc>.

## Planned features

### Module 1 — Robot Builder (available now)
- Add **revolute** (cylinder) and **prismatic** (square block) joints one at a time.
- Attach each new joint to the **base** or to **any existing joint**, choosing the
  mount offset and axis direction with a live preview of the resulting chain.
  Inserting mid-chain keeps the chain serial: downstream joints move with the new joint.
- Edit every joint's offset and axis direction in place, with quick axis presets
  (Z/X/Y, flip) and joint type switch.
- **Links are explicit and selectable**: add a link and pick which two joints it
  connects (the base and the end effector are valid endpoints too). Click a beam in
  3D or its row in the list to edit the endpoints.
- Joint sliders for the configuration `q` with live forward kinematics.
- **Click-to-place**: arm **+ Revolute** / **+ Prismatic** and click the base plate or a
  face/side of an existing joint; the new joint snaps to the face center with its axis along
  the face normal (green preview, then **Add joint**; the mode stays armed for the next one).
  **+ Link** then asks you to click two endpoints (base plate, joint, end effector) to create
  the link.
- CAD-style views (iso, top, bottom, front, back, left, right) and **Save JPG** of the
  current 3D view on a white background.
- Built-in presets: 2R planar, 3R spatial, SCARA.
- Autosave in `localStorage` and JSON export/import of the project.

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
